<script lang="ts">
  import { untrack } from "svelte";
  import { SvelteMap } from "svelte/reactivity";
  import { MessageSquarePlus, X } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button";
  import {
    layout_anchored_cards,
    partition_annotations,
  } from "$lib/features/annotation/domain/annotation";
  import type {
    AnnotationAnchor,
    AnnotationComposerState,
    DocumentAnnotation,
  } from "$lib/features/annotation/types/annotation";
  import AnnotationCard from "./annotation_card.svelte";
  import AnnotationComposer from "./annotation_composer.svelte";

  const COMPOSER_LAYOUT_ID = "__composer__";
  const DEFAULT_CARD_HEIGHT = 92;
  const DEFAULT_COMPOSER_HEIGHT = 176;
  const CARD_GAP = 8;
  const SECTION_GAP = 12;

  interface Props {
    writable: boolean;
    annotations: readonly DocumentAnnotation[];
    local_anchors: Readonly<Record<string, AnnotationAnchor>>;
    active_id: string | null;
    composer: AnnotationComposerState | null;
    deleting_ids: readonly string[];
    delete_errors: Readonly<Record<string, string>>;
    anchor_tops: Readonly<Record<string, number>>;
    composer_top: number | null;
    editor_scroll_top: number;
    editor_content_height: number;
    loading: boolean;
    error: string | null;
    pending_notice: string | null;
    on_start_whole: () => void;
    on_update_composer: (content: string) => void;
    on_submit_composer: () => void;
    on_cancel_composer: () => void;
    on_select: (id: string, reveal: boolean) => void;
    on_delete: (id: string) => void;
    on_dismiss_notice: () => void;
  }

  let {
    writable,
    annotations,
    local_anchors,
    active_id,
    composer,
    deleting_ids,
    delete_errors,
    anchor_tops,
    composer_top,
    editor_scroll_top,
    editor_content_height,
    loading,
    error,
    pending_notice,
    on_start_whole,
    on_update_composer,
    on_submit_composer,
    on_cancel_composer,
    on_select,
    on_delete,
    on_dismiss_notice,
  }: Props = $props();

  let rail_el = $state<HTMLElement | null>(null);
  let top_section_height = $state(48);
  const card_heights = new SvelteMap<string, number>();

  const partitioned = $derived(
    partition_annotations(annotations, local_anchors),
  );

  const positioned_cards = $derived.by(() => {
    const inputs: Array<{ id: string; desired_top: number; height: number }> =
      [];
    for (const item of partitioned.anchored) {
      inputs.push({
        id: item.id,
        desired_top: anchor_tops[item.id] ?? 0,
        height: card_heights.get(item.id) ?? DEFAULT_CARD_HEIGHT,
      });
    }
    if (composer?.kind === "selection") {
      inputs.push({
        id: COMPOSER_LAYOUT_ID,
        desired_top: composer_top ?? composer.top,
        height: card_heights.get(COMPOSER_LAYOUT_ID) ?? DEFAULT_COMPOSER_HEIGHT,
      });
    }
    const laid_out = layout_anchored_cards(
      inputs,
      top_section_height + SECTION_GAP,
      CARD_GAP,
    );
    const map = new Map<string, number>();
    for (const item of laid_out) map.set(item.id, item.top);
    return map;
  });

  const stage_height = $derived.by(() => {
    let bottom = top_section_height + 24;
    for (const [id, top] of positioned_cards) {
      const height =
        card_heights.get(id) ??
        (id === COMPOSER_LAYOUT_ID
          ? DEFAULT_COMPOSER_HEIGHT
          : DEFAULT_CARD_HEIGHT);
      bottom = Math.max(bottom, top + height + 24);
    }
    return Math.max(editor_content_height, bottom);
  });

  // Follow editor scroll so aligned cards stay next to their highlighted text.
  $effect(() => {
    const scroll_top = editor_scroll_top;
    if (rail_el && Math.abs(rail_el.scrollTop - scroll_top) > 1) {
      rail_el.scrollTop = scroll_top;
    }
  });

  // When an anchored annotation is clicked in the document, make sure its
  // card is visible inside the rail even if crowded cards pushed it down.
  $effect(() => {
    const id = active_id;
    if (!id || !rail_el) return;
    untrack(() => {
      const card = rail_el?.querySelector<HTMLElement>(
        `[data-annotation-card="${CSS.escape(id)}"]`,
      );
      card?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  });

  function observe_top_section(node: HTMLElement) {
    const update = () => {
      top_section_height = Math.ceil(node.getBoundingClientRect().height);
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return {
      destroy() {
        observer.disconnect();
      },
    };
  }

  function observe_card_height(node: HTMLElement, id: string) {
    let current_id = id;
    const update = () => {
      const next = Math.ceil(node.getBoundingClientRect().height);
      if (next > 0 && card_heights.get(current_id) !== next) {
        card_heights.set(current_id, next);
      }
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return {
      update(next_id: string) {
        current_id = next_id;
        update();
      },
      destroy() {
        observer.disconnect();
        card_heights.delete(current_id);
      },
    };
  }
</script>

<aside class="AnnotationRail" bind:this={rail_el} aria-label="文档批注">
  <div class="AnnotationRail__stage" style:min-height="{stage_height}px">
    <div class="AnnotationRail__top" use:observe_top_section>
      <div class="AnnotationRail__header">
        <span class="AnnotationRail__title">
          批注{#if annotations.length > 0}
            <span class="AnnotationRail__count">{annotations.length}</span>
          {/if}
        </span>
        {#if writable && !composer}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="AnnotationRail__whole-btn"
            onclick={on_start_whole}
          >
            <MessageSquarePlus class="size-3.5" />
            <span>批注整篇</span>
          </Button>
        {/if}
      </div>

      {#if pending_notice}
        <div class="AnnotationRail__notice" role="status">
          <span>{pending_notice}</span>
          <button
            type="button"
            class="AnnotationRail__notice-close"
            onclick={on_dismiss_notice}
            aria-label="关闭提示"
          >
            <X class="size-3.5" />
          </button>
        </div>
      {/if}

      {#if error}
        <p class="AnnotationRail__error" role="alert">
          批注读取失败：{error}
        </p>
      {/if}

      {#if composer?.kind === "whole"}
        <AnnotationComposer
          {composer}
          on_update={on_update_composer}
          on_submit={on_submit_composer}
          on_cancel={on_cancel_composer}
        />
      {/if}

      {#if partitioned.top.length > 0}
        <div class="AnnotationRail__top-list" data-annotation-section="top">
          {#each partitioned.top as item (item.id)}
            <AnnotationCard
              annotation={item}
              active={active_id === item.id}
              deleting={deleting_ids.includes(item.id)}
              delete_error={delete_errors[item.id] ?? null}
              on_select={() => on_select(item.id, false)}
              on_delete={() => on_delete(item.id)}
            />
          {/each}
        </div>
      {:else if !loading && !error && annotations.length === 0 && !composer}
        <p class="AnnotationRail__empty">暂无批注</p>
      {/if}
    </div>

    <div class="AnnotationRail__anchored" data-annotation-section="anchored">
      {#each partitioned.anchored as item (item.id)}
        <div
          class="AnnotationRail__slot"
          style:top="{positioned_cards.get(item.id) ?? top_section_height}px"
          use:observe_card_height={item.id}
        >
          <AnnotationCard
            annotation={item}
            active={active_id === item.id}
            deleting={deleting_ids.includes(item.id)}
            delete_error={delete_errors[item.id] ?? null}
            is_locally_anchored={Object.hasOwn(local_anchors, item.id)}
            on_select={() => on_select(item.id, true)}
            on_delete={() => on_delete(item.id)}
          />
        </div>
      {/each}

      {#if composer?.kind === "selection"}
        <div
          class="AnnotationRail__slot"
          style:top="{positioned_cards.get(COMPOSER_LAYOUT_ID) ??
            top_section_height}px"
          use:observe_card_height={COMPOSER_LAYOUT_ID}
        >
          <AnnotationComposer
            {composer}
            on_update={on_update_composer}
            on_submit={on_submit_composer}
            on_cancel={on_cancel_composer}
          />
        </div>
      {/if}
    </div>
  </div>
</aside>

<style>
  .AnnotationRail {
    width: 17.5rem;
    flex-shrink: 0;
    height: 100%;
    overflow-y: auto;
    border-inline-start: 1px solid var(--border);
    background-color: color-mix(in oklch, var(--muted) 22%, var(--background));
  }

  .AnnotationRail__stage {
    position: relative;
    width: 100%;
  }

  .AnnotationRail__top {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    gap: var(--space-2, 0.5rem);
    padding: var(--space-3, 0.75rem);
  }

  .AnnotationRail__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2, 0.5rem);
    min-height: 1.75rem;
  }

  .AnnotationRail__title {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5, 0.375rem);
    font-size: var(--text-xs, 0.75rem);
    font-weight: 600;
    color: var(--muted-foreground);
  }

  .AnnotationRail__count {
    padding: 0 0.375rem;
    border-radius: 9999px;
    background-color: var(--muted);
    color: var(--foreground);
    font-size: 0.7rem;
  }

  :global(.AnnotationRail__whole-btn) {
    height: 1.625rem;
    padding-inline: var(--space-2, 0.5rem);
    font-size: var(--text-xs, 0.75rem);
    gap: var(--space-1, 0.25rem);
  }

  .AnnotationRail__notice {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-2, 0.5rem);
    padding: var(--space-2, 0.5rem);
    border: 1px solid var(--warning-border, #d97706);
    border-radius: var(--radius-sm, 0.25rem);
    background-color: var(
      --warning-bg,
      color-mix(in oklch, var(--accent) 45%, var(--card))
    );
    color: var(--foreground);
    font-size: 0.7rem;
    line-height: 1.45;
  }

  .AnnotationRail__notice-close {
    flex-shrink: 0;
    border: none;
    background: transparent;
    color: var(--muted-foreground);
    cursor: pointer;
    padding: 0;
  }

  .AnnotationRail__error {
    margin: 0;
    font-size: var(--text-xs, 0.75rem);
    color: var(--destructive);
    overflow-wrap: anywhere;
  }

  .AnnotationRail__empty {
    margin: 0;
    font-size: var(--text-xs, 0.75rem);
    color: var(--muted-foreground);
  }

  .AnnotationRail__top-list {
    display: flex;
    flex-direction: column;
    gap: var(--space-2, 0.5rem);
  }

  .AnnotationRail__anchored {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .AnnotationRail__slot {
    position: absolute;
    inset-inline: var(--space-3, 0.75rem);
    pointer-events: auto;
    transition: top 120ms ease;
  }
</style>
