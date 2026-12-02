import type { AnnotationsPort } from "$lib/features/annotation/ports";
import type { AnnotationStore } from "$lib/features/annotation/state/annotation_store.svelte";
import { validate_annotation_content } from "$lib/features/annotation/domain/annotation";
import {
  AnnotationNotFoundError,
  AnnotationPublishPendingError,
  type SelectionQuote,
} from "$lib/features/annotation/types/annotation";
import type { VaultStore } from "$lib/features/vault";
import type { EditorStore } from "$lib/features/editor";
import { is_draft_note_path } from "$lib/features/note";
import { error_message } from "$lib/shared/utils/error_message";

const PUBLISH_PENDING_CREATE_NOTICE =
  "批注仍在排队发布，同步完成后会自动出现，请勿重复提交。";
const PUBLISH_PENDING_DELETE_NOTICE =
  "删除请求仍在排队发布，同步完成后会自动更新，请勿重复操作。";

export class AnnotationService {
  private load_revision = 0;

  constructor(
    private readonly port: AnnotationsPort,
    private readonly store: AnnotationStore,
    private readonly vault_store: VaultStore,
    private readonly editor_store: EditorStore,
  ) {}

  watch_events(): () => void {
    return this.port.subscribe(() => {
      this.store.pending_notice = null;
      void this.refresh_current();
    });
  }

  async refresh_current(): Promise<void> {
    const source = this.vault_store.vault?.id ?? null;
    const open_note = this.editor_store.open_note;
    const path = open_note?.meta.path ?? null;
    if (!source || !path || is_draft_note_path(path)) {
      this.store.clear_document();
      return;
    }

    const revision = ++this.load_revision;
    const doc_changed =
      this.store.source !== source || this.store.path !== path;
    if (doc_changed) {
      this.store.clear_document();
      this.store.source = source;
      this.store.path = path;
    }
    this.store.loading = true;
    try {
      const result = await this.port.get(source, path);
      if (revision !== this.load_revision) return;
      if (
        this.vault_store.vault?.id !== source ||
        this.editor_store.open_note?.meta.path !== path
      )
        return;
      this.store.set_document({
        source: result.source,
        path: result.path,
        base: result.base,
        annotations: result.annotations,
      });
    } catch (error) {
      if (revision !== this.load_revision) return;
      if (error instanceof AnnotationNotFoundError) {
        this.store.annotations = [];
        this.store.base = null;
        this.store.error = null;
        return;
      }
      this.store.error = error_message(error);
    } finally {
      if (revision === this.load_revision) this.store.loading = false;
    }
  }

  start_create(selection: SelectionQuote | null): boolean {
    const vault = this.vault_store.vault;
    const open_note = this.editor_store.open_note;
    if (
      !vault ||
      vault.read_only ||
      !open_note ||
      is_draft_note_path(open_note.meta.path)
    )
      return false;
    this.store.pending_notice = null;
    if (selection) {
      this.store.composer = {
        kind: "selection",
        source: vault.id,
        path: open_note.meta.path,
        quote: selection.quote,
        prefix: selection.prefix,
        suffix: selection.suffix,
        range: { from: selection.from, to: selection.to },
        top: selection.top,
        content: "",
        submitting: false,
        error: null,
      };
    } else {
      this.store.composer = {
        kind: "whole",
        source: vault.id,
        path: open_note.meta.path,
        content: "",
        submitting: false,
        error: null,
      };
    }
    return true;
  }

  update_composer_content(content: string): void {
    const composer = this.store.composer;
    if (!composer || composer.submitting) return;
    this.store.composer = { ...composer, content, error: null };
  }

  cancel_composer(): void {
    if (this.store.composer?.submitting) return;
    this.store.composer = null;
  }

  async submit_composer(): Promise<boolean> {
    const composer = this.store.composer;
    if (!composer || composer.submitting) return false;
    const problem = validate_annotation_content(composer.content);
    if (problem) {
      this.store.composer = { ...composer, error: problem };
      return false;
    }

    this.store.composer = { ...composer, submitting: true, error: null };
    try {
      const result = await this.port.create(
        composer.kind === "selection"
          ? {
              source: composer.source,
              path: composer.path,
              content: composer.content,
              quote: composer.quote,
              prefix: composer.prefix,
              suffix: composer.suffix,
            }
          : {
              source: composer.source,
              path: composer.path,
              content: composer.content,
            },
      );
      if (
        this.store.source === composer.source &&
        this.store.path === composer.path
      ) {
        this.store.add_created(
          result.annotation,
          composer.kind === "selection" ? composer.range : null,
        );
      }
      this.store.composer = null;
      return true;
    } catch (error) {
      if (error instanceof AnnotationPublishPendingError) {
        this.store.composer = null;
        this.store.pending_notice = PUBLISH_PENDING_CREATE_NOTICE;
        return false;
      }
      if (this.store.composer) {
        this.store.composer = {
          ...this.store.composer,
          submitting: false,
          error: error_message(error),
        };
      }
      return false;
    }
  }

  async delete_annotation(id: string): Promise<boolean> {
    const source = this.store.source;
    const item = this.store.annotations.find(
      (annotation) => annotation.id === id,
    );
    if (!source || !item || !item.deletable) return false;
    if (this.store.deleting_ids.includes(id)) return false;

    this.store.clear_delete_error(id);
    this.store.set_deleting(id, true);
    try {
      await this.port.remove(source, id);
      this.store.remove_annotation(id);
      return true;
    } catch (error) {
      if (error instanceof AnnotationPublishPendingError) {
        this.store.pending_notice = PUBLISH_PENDING_DELETE_NOTICE;
        return false;
      }
      this.store.set_delete_error(id, error_message(error));
      return false;
    } finally {
      this.store.set_deleting(id, false);
    }
  }

  select_annotation(id: string | null): void {
    this.store.active_id = id;
  }

  set_sheet_open(open: boolean): void {
    this.store.sheet_open = open;
  }

  dismiss_pending_notice(): void {
    this.store.pending_notice = null;
  }
}
