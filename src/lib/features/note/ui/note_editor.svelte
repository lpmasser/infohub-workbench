<script lang="ts">
  import { use_app_context } from "$lib/app/context/app_context.svelte";
  import { ACTION_IDS } from "$lib/app";
  import { AnnotationRail, AnnotationSheet } from "$lib/features/annotation";
  import { is_draft_note_path } from "$lib/features/note/domain/ensure_open_note";
  import type { OpenNoteState } from "$lib/shared/types/editor";
  import FileTextIcon from "@lucide/svelte/icons/file-text";
  import MessageSquareText from "@lucide/svelte/icons/message-square-text";
  import PlusIcon from "@lucide/svelte/icons/plus";
  import { HotkeyKey } from "$lib/features/hotkey";
  import { Button } from "$lib/components/ui/button";

  const { stores, action_registry } = use_app_context();

  const narrow_query = "(max-width: 640px)";
  let is_narrow = $state(
    typeof matchMedia === "function" && matchMedia(narrow_query).matches,
  );
  $effect(() => {
    if (typeof matchMedia !== "function") return;
    const query = matchMedia(narrow_query);
    const update = () => (is_narrow = query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  });

  const open_note = $derived(stores.editor.open_note);
  const note_saved = $derived(
    open_note !== null && !is_draft_note_path(open_note.meta.path),
  );
  const writable = $derived(!stores.vault.vault?.read_only && note_saved);
  const annotation_store = stores.annotation;
  const doc_matches = $derived(
    open_note !== null &&
      stores.vault.vault?.id === annotation_store.source &&
      open_note.meta.path === annotation_store.path,
  );
  const doc_annotations = $derived(
    doc_matches ? annotation_store.annotations : [],
  );
  const doc_composer = $derived(doc_matches ? annotation_store.composer : null);
  const show_rail = $derived(
    !is_narrow &&
      note_saved &&
      (doc_annotations.length > 0 ||
        doc_composer !== null ||
        annotation_store.pending_notice !== null ||
        annotation_store.error !== null),
  );
  const show_floating_trigger = $derived(
    note_saved &&
      (is_narrow
        ? writable ||
          doc_annotations.length > 0 ||
          annotation_store.pending_notice !== null ||
          annotation_store.error !== null
        : !show_rail && writable),
  );

  const create_note_hotkey = $derived(
    stores.ui.hotkeys_config.bindings.find(
      (b) => b.action_id === ACTION_IDS.note_create,
    )?.key ?? null,
  );

  function mount_editor(node: HTMLDivElement, note: OpenNoteState) {
    void action_registry.execute(ACTION_IDS.app_editor_mount, node, note);

    return {
      destroy() {
        void action_registry.execute(ACTION_IDS.app_editor_unmount);
      },
    };
  }
</script>

<div class="NoteEditor">
  {#if open_note}
    <div class="NoteEditor__workspace">
      <div class="NoteEditor__editor-pane">
        <div use:mount_editor={open_note} class="NoteEditor__content"></div>
        {#if show_floating_trigger}
          <button
            type="button"
            class="NoteEditor__annotate-trigger"
            data-annotation-trigger
            onclick={() => {
              if (is_narrow) {
                void action_registry.execute(
                  ACTION_IDS.annotation_set_sheet_open,
                  true,
                );
              } else {
                void action_registry.execute(
                  ACTION_IDS.annotation_request_whole,
                );
              }
            }}
            aria-label={is_narrow ? "打开批注" : "批注整篇"}
          >
            <MessageSquareText class="size-3.5" />
            <span>
              {#if is_narrow}
                批注{#if doc_annotations.length > 0}
                  ({doc_annotations.length}){/if}
              {:else}
                批注整篇
              {/if}
            </span>
          </button>
        {/if}
      </div>

      {#if show_rail}
        <AnnotationRail
          {writable}
          annotations={doc_annotations}
          local_anchors={annotation_store.local_anchors}
          active_id={annotation_store.active_id}
          composer={doc_composer}
          deleting_ids={annotation_store.deleting_ids}
          delete_errors={annotation_store.delete_errors}
          anchor_tops={annotation_store.anchor_tops}
          composer_top={annotation_store.composer_top}
          editor_scroll_top={annotation_store.editor_scroll_top}
          editor_content_height={annotation_store.editor_content_height}
          loading={annotation_store.loading}
          error={annotation_store.error}
          pending_notice={annotation_store.pending_notice}
          on_start_whole={() =>
            void action_registry.execute(ACTION_IDS.annotation_request_whole)}
          on_update_composer={(content) =>
            void action_registry.execute(
              ACTION_IDS.annotation_update_content,
              content,
            )}
          on_submit_composer={() =>
            void action_registry.execute(ACTION_IDS.annotation_submit)}
          on_cancel_composer={() =>
            void action_registry.execute(ACTION_IDS.annotation_cancel)}
          on_select={(id, reveal) =>
            void action_registry.execute(ACTION_IDS.annotation_select, {
              id,
              reveal,
            })}
          on_delete={(id) =>
            void action_registry.execute(ACTION_IDS.annotation_delete, id)}
          on_dismiss_notice={() =>
            void action_registry.execute(ACTION_IDS.annotation_dismiss_notice)}
        />
      {/if}

      {#if is_narrow && note_saved}
        <AnnotationSheet
          open={annotation_store.sheet_open || doc_composer !== null}
          {writable}
          annotations={doc_annotations}
          local_anchors={annotation_store.local_anchors}
          active_id={annotation_store.active_id}
          composer={doc_composer}
          deleting_ids={annotation_store.deleting_ids}
          delete_errors={annotation_store.delete_errors}
          error={annotation_store.error}
          pending_notice={annotation_store.pending_notice}
          on_close={() => {
            void action_registry.execute(
              ACTION_IDS.annotation_set_sheet_open,
              false,
            );
            if (doc_composer && !doc_composer.submitting) {
              void action_registry.execute(ACTION_IDS.annotation_cancel);
            }
          }}
          on_start_whole={() =>
            void action_registry.execute(ACTION_IDS.annotation_request_whole)}
          on_update_composer={(content) =>
            void action_registry.execute(
              ACTION_IDS.annotation_update_content,
              content,
            )}
          on_submit_composer={() =>
            void action_registry.execute(ACTION_IDS.annotation_submit)}
          on_cancel_composer={() =>
            void action_registry.execute(ACTION_IDS.annotation_cancel)}
          on_select={(id, reveal) =>
            void action_registry.execute(ACTION_IDS.annotation_select, {
              id,
              reveal,
            })}
          on_delete={(id) =>
            void action_registry.execute(ACTION_IDS.annotation_delete, id)}
          on_dismiss_notice={() =>
            void action_registry.execute(ACTION_IDS.annotation_dismiss_notice)}
        />
      {/if}
    </div>
  {:else}
    <div class="NoteEditor__empty">
      <div class="NoteEditor__empty-content">
        <div class="NoteEditor__empty-icon">
          <FileTextIcon />
        </div>
        <p class="NoteEditor__empty-title">No note open</p>
        <p class="NoteEditor__empty-hint">
          Select a note from the sidebar or create a new one
        </p>
        <div class="NoteEditor__empty-actions">
          <Button
            variant="default"
            size="sm"
            onclick={() => void action_registry.execute(ACTION_IDS.note_create)}
          >
            <PlusIcon />
            New note
          </Button>
          {#if create_note_hotkey}
            <span class="NoteEditor__empty-shortcut-label">or press</span>
            <HotkeyKey hotkey={create_note_hotkey} />
          {/if}
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .NoteEditor {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    height: 100%;
    min-height: 0;
  }

  .NoteEditor__workspace {
    display: flex;
    flex: 1;
    min-height: 0;
    min-width: 0;
    overflow: hidden;
  }

  .NoteEditor__editor-pane {
    position: relative;
    flex: 1;
    min-width: 0;
    min-height: 0;
    height: 100%;
  }

  .NoteEditor__content {
    width: 100%;
    height: 100%;
  }

  .NoteEditor__annotate-trigger {
    position: absolute;
    top: var(--space-3, 0.75rem);
    inset-inline-end: var(--space-3, 0.75rem);
    z-index: 10;
    display: inline-flex;
    align-items: center;
    gap: var(--space-1, 0.25rem);
    padding: var(--space-1, 0.25rem) var(--space-2-5, 0.625rem);
    border: 1px solid var(--border);
    border-radius: 9999px;
    background-color: color-mix(in oklch, var(--background) 92%, transparent);
    color: var(--muted-foreground);
    font-size: var(--text-xs, 0.75rem);
    cursor: pointer;
    box-shadow: 0 1px 4px rgb(0 0 0 / 0.06);
    transition:
      color var(--duration-fast) var(--ease-default),
      border-color var(--duration-fast) var(--ease-default),
      background-color var(--duration-fast) var(--ease-default);
  }

  .NoteEditor__annotate-trigger:hover {
    color: var(--foreground);
    border-color: var(--ring);
    background-color: var(--card);
  }

  @media (max-width: 640px) {
    .NoteEditor {
      --editor-padding-x: var(--space-4);
      --editor-padding-y: var(--space-5);
    }

    .NoteEditor :global(.md-annotation-marker) {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      vertical-align: super;
      margin-inline-start: 2px;
      padding: 0 4px;
      min-width: 18px;
      height: 18px;
      border: 1px solid var(--warning, #d97706);
      border-radius: 9999px;
      background-color: color-mix(
        in oklch,
        var(--warning, #f59e0b) 20%,
        var(--card)
      );
      color: var(--warning, #b45309);
      font-size: 11px;
      font-weight: 600;
      line-height: 1;
      cursor: pointer;
    }

    .NoteEditor :global(.md-annotation-marker--active) {
      background-color: var(--warning, #d97706);
      color: var(--background);
    }
  }

  .NoteEditor__empty {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    min-height: 0;
  }

  .NoteEditor__empty-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-3);
    text-align: center;
    padding: var(--space-6);
  }

  .NoteEditor__empty-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: calc(var(--size-icon-lg) * 2);
    height: calc(var(--size-icon-lg) * 2);
    border-radius: var(--radius-md);
    background-color: var(--muted);
    color: var(--muted-foreground);
  }

  :global(.NoteEditor__empty-icon svg) {
    width: var(--size-icon-lg);
    height: var(--size-icon-lg);
  }

  .NoteEditor__empty-title {
    font-family: var(--font-heading, var(--font-sans));
    font-size: 1.25rem;
    font-weight: 500;
    color: var(--foreground);
  }

  .NoteEditor__empty-hint {
    font-size: var(--text-sm);
    color: var(--muted-foreground);
    max-width: calc(var(--space-6) * 10);
  }

  .NoteEditor__empty-actions {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    margin-top: var(--space-2);
  }

  .NoteEditor__empty-shortcut-label {
    font-size: var(--text-xs);
    color: var(--muted-foreground);
  }
</style>
