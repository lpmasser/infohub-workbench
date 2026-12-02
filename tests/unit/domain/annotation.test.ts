import { describe, expect, it, vi } from "vitest";
import { render } from "svelte/server";
import {
  AnnotationPublishPendingError,
  AnnotationRail,
  AnnotationService,
  AnnotationStore,
  layout_anchored_cards,
  partition_annotations,
  type AnnotationsPort,
  type DocumentAnnotation,
} from "$lib/features/annotation";
import { EditorStore } from "$lib/features/editor";
import { VaultStore } from "$lib/features/vault";
import {
  as_markdown_text,
  as_note_path,
  as_vault_id,
  as_vault_path,
} from "$lib/shared/types/ids";

function make_annotation(
  overrides: Partial<DocumentAnnotation> & { id: string },
): DocumentAnnotation {
  return {
    author: "alice",
    via: "web",
    created: "2026-12-02T07:30:00.000Z",
    content: "内容",
    quote: "原文",
    state: "anchored",
    anchor: { from: 10, to: 12 },
    deletable: true,
    ...overrides,
  };
}

describe("external annotations contract", () => {
  it("partitions whole, missing, and ambiguous into the top section and anchored into the anchored section", () => {
    const items: DocumentAnnotation[] = [
      make_annotation({
        id: "a1",
        state: "anchored",
        anchor: { from: 0, to: 4 },
      }),
      make_annotation({ id: "w1", state: "whole", anchor: null, quote: null }),
      make_annotation({
        id: "m1",
        state: "missing",
        anchor: null,
        quote: "删掉的句子",
      }),
      make_annotation({
        id: "amb1",
        state: "ambiguous",
        anchor: null,
        quote: "重复出现的词",
      }),
      make_annotation({
        id: "unsaved1",
        state: "missing",
        anchor: null,
        quote: "未保存的新词",
      }),
    ];

    const result = partition_annotations(items, {
      unsaved1: { from: 20, to: 26 },
    });

    expect(result.top.map((item) => item.id)).toEqual(["w1", "m1", "amb1"]);
    expect(result.anchored.map((item) => item.id)).toEqual(["a1", "unsaved1"]);
  });

  it("stacks crowded anchored cards downward without overlapping", () => {
    const placed = layout_anchored_cards(
      [
        { id: "c1", desired_top: 100, height: 80 },
        { id: "c2", desired_top: 110, height: 80 },
        { id: "c3", desired_top: 120, height: 80 },
      ],
      140,
      8,
    );

    expect(placed).toEqual([
      { id: "c1", top: 140 },
      { id: "c2", top: 228 },
      { id: "c3", top: 316 },
    ]);
  });

  it("renders right rail sections by state, hides creation when read-only, and renders delete strictly by deletable", () => {
    const annotations: DocumentAnnotation[] = [
      make_annotation({
        id: "w1",
        state: "whole",
        anchor: null,
        quote: null,
        content: "整篇意见",
        deletable: false,
      }),
      make_annotation({
        id: "m1",
        state: "missing",
        anchor: null,
        quote: "旧句子",
        content: "改一下",
        deletable: true,
      }),
      make_annotation({
        id: "amb1",
        state: "ambiguous",
        anchor: null,
        quote: "重复词",
        content: "多处匹配意见",
        deletable: false,
      }),
      make_annotation({
        id: "a1",
        state: "anchored",
        anchor: { from: 5, to: 10 },
        quote: "定位词",
        content: "精准定位意见",
        deletable: true,
      }),
    ];

    const base_props = {
      annotations,
      local_anchors: {},
      active_id: null,
      composer: null,
      deleting_ids: [],
      delete_errors: {},
      anchor_tops: { a1: 200 },
      composer_top: null,
      editor_scroll_top: 0,
      editor_content_height: 600,
      loading: false,
      error: null,
      pending_notice: null,
      on_start_whole: () => {},
      on_update_composer: () => {},
      on_submit_composer: () => {},
      on_cancel_composer: () => {},
      on_select: () => {},
      on_delete: () => {},
      on_dismiss_notice: () => {},
    };

    const readonly_html = render(AnnotationRail, {
      props: { ...base_props, writable: false },
    }).body;
    expect(readonly_html).not.toContain("批注整篇");
    expect(readonly_html).toContain("原文已找不到");
    expect(readonly_html).toContain("旧句子");
    expect(readonly_html).toContain("重复词");

    const top_section = readonly_html
      .split('data-annotation-section="top"')[1]
      ?.split('data-annotation-section="anchored"')[0];
    const anchored_section = readonly_html.split(
      'data-annotation-section="anchored"',
    )[1];
    expect(top_section).toContain('data-annotation-card="w1"');
    expect(top_section).toContain('data-annotation-card="m1"');
    expect(top_section).toContain('data-annotation-card="amb1"');
    expect(top_section).not.toContain('data-annotation-card="a1"');
    expect(anchored_section).toContain('data-annotation-card="a1"');

    // Delete button count must equal the number of deletable: true annotations (2).
    const delete_buttons = readonly_html.match(/aria-label="删除批注"/g) ?? [];
    expect(delete_buttons).toHaveLength(2);

    const writable_html = render(AnnotationRail, {
      props: { ...base_props, writable: true },
    }).body;
    expect(writable_html).toContain("批注整篇");
  });

  it("blocks creation on read-only sources, blocks deleting non-deletable items, and surfaces 504 PUBLISH_PENDING without allowing resubmit", async () => {
    const store = new AnnotationStore();
    const vault_store = new VaultStore();
    const editor_store = new EditorStore();
    const remove_spy = vi.fn<AnnotationsPort["remove"]>();
    const create_spy = vi.fn<AnnotationsPort["create"]>();
    const port: AnnotationsPort = {
      get: vi.fn(),
      create: create_spy,
      remove: remove_spy,
      subscribe: () => () => {},
    };

    const service = new AnnotationService(
      port,
      store,
      vault_store,
      editor_store,
    );

    const note_path = as_note_path("docs/a.md");
    editor_store.set_open_note({
      meta: {
        id: note_path,
        path: note_path,
        name: "a",
        title: "a",
        size_bytes: 10,
        version: '"sha256-v1"',
      },
      markdown: as_markdown_text("hello"),
      buffer_id: "b1",
      is_dirty: false,
    });

    vault_store.set_vault({
      id: as_vault_id("main"),
      name: "main",
      path: as_vault_path("main"),
      created_at: 0,
      read_only: true,
    });
    expect(service.start_create(null)).toBe(false);
    expect(store.composer).toBeNull();

    vault_store.set_vault({
      id: as_vault_id("workspace"),
      name: "我的工作区",
      path: as_vault_path("workspace"),
      created_at: 0,
      read_only: false,
    });
    store.set_document({
      source: as_vault_id("workspace"),
      path: "docs/a.md",
      base: '"sha256-v1"',
      annotations: [
        make_annotation({ id: "agent-1", via: null, deletable: false }),
      ],
    });
    expect(await service.delete_annotation("agent-1")).toBe(false);
    expect(remove_spy).not.toHaveBeenCalled();

    create_spy.mockRejectedValueOnce(
      new AnnotationPublishPendingError("仍在排队"),
    );
    expect(service.start_create(null)).toBe(true);
    service.update_composer_content("测试排队");
    expect(await service.submit_composer()).toBe(false);
    expect(store.composer).toBeNull();
    expect(store.pending_notice).toContain("排队");
  });
});
