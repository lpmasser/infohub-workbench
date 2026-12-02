<script lang="ts">
  import { untrack } from "svelte";
  import { MessageSquarePlus, X } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button";
  import { partition_annotations } from "$lib/features/annotation/domain/annotation";
  import type {
    AnnotationAnchor,
    AnnotationComposerState,
    DocumentAnnotation,
  } from "$lib/features/annotation/types/annotation";
  import AnnotationCard from "./annotation_card.svelte";
  import AnnotationComposer from "./annotation_composer.svelte";

  interface Props {
    open: boolean;
    writable: boolean;
    annotations: readonly DocumentAnnotation[];
    local_anchors: Readonly<Record<string, AnnotationAnchor>>;
    active_id: string | null;
    composer: AnnotationComposerState | null;
    deleting_ids: readonly string[];
    delete_errors: Readonly<Record<string, string>>;
    error: string | null;
    pending_notice: string | null;
    on_close: () => void;
    on_start_whole: () => void;
    on_update_composer: (content: string) => void;
    on_submit_composer: () => void;
    on_cancel_composer: () => void;
    on_select: (id: string, reveal: boolean) => void;
    on_delete: (id: string) => void;
    on_dismiss_notice: () => void;
  }

  let {
    open,
    writable,
    annotations,
    local_anchors,
    active_id,
    composer,
    deleting_ids,
    delete_errors,
    error,
    pending_notice,
    on_close,
    on_start_whole,
    on_update_composer,
    on_submit_composer,
    on_cancel_composer,
    on_select,
    on_delete,
    on_dismiss_notice,
  }: Props = $props();

  let body_el = $state<HTMLElement | null>(null);
  const partitioned = $derived(
    partition_annotations(annotations, local_anchors),
  );

  $effect(() => {
    const id = active_id;
    if (!open || !id || !body_el) return;
    untrack(() => {
      const card = body_el?.querySelector<HTMLElement>(
        `[data-annotation-card="${CSS.escape(id)}"]`,
      );
      card?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  });
</script>

{#if open}
  <div class="AnnotationSheetBackdrop" role="presentation" onclick={on_close}>
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <div
      class="AnnotationSheet"
      role="dialog"
      tabindex="-1"
      aria-modal="true"
      aria-label="文档批注"
      onclick={(event) => event.stopPropagation()}
    >
      <header class="AnnotationSheet__header">
        <span class="AnnotationSheet__title">
          批注{#if annotations.length > 0}
            <span class="AnnotationSheet__count">{annotations.length}</span>
          {/if}
        </span>
        <div class="AnnotationSheet__actions">
          {#if writable && !composer}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              class="AnnotationSheet__whole-btn"
              onclick={on_start_whole}
            >
              <MessageSquarePlus class="size-3.5" />
              <span>批注整篇</span>
            </Button>
          {/if}
          <button
            type="button"
            class="AnnotationSheet__close"
            onclick={on_close}
            aria-label="关闭批注"
          >
            <X class="size-4" />
          </button>
        </div>
      </header>

      <div class="AnnotationSheet__body" bind:this={body_el}>
        {#if pending_notice}
          <div class="AnnotationSheet__notice" role="status">
            <span>{pending_notice}</span>
            <button
              type="button"
              class="AnnotationSheet__notice-close"
              onclick={on_dismiss_notice}
              aria-label="关闭提示"
            >
              <X class="size-3.5" />
            </button>
          </div>
        {/if}

        {#if error}
          <p class="AnnotationSheet__error" role="alert">
            批注读取失败：{error}
          </p>
        {/if}

        {#if composer}
          <AnnotationComposer
            {composer}
            on_update={on_update_composer}
            on_submit={on_submit_composer}
            on_cancel={on_cancel_composer}
          />
        {/if}

        {#each partitioned.top as item (item.id)}
          <AnnotationCard
            annotation={item}
            active={active_id === item.id}
            deleting={deleting_ids.includes(item.id)}
            delete_error={delete_errors[item.id] ?? null}
            show_quote
            on_select={() => on_select(item.id, false)}
            on_delete={() => on_delete(item.id)}
          />
        {/each}

        {#each partitioned.anchored as item (item.id)}
          <AnnotationCard
            annotation={item}
            active={active_id === item.id}
            deleting={deleting_ids.includes(item.id)}
            delete_error={delete_errors[item.id] ?? null}
            is_locally_anchored={Object.hasOwn(local_anchors, item.id)}
            show_quote
            on_select={() => {
              on_select(item.id, true);
              on_close();
            }}
            on_delete={() => on_delete(item.id)}
          />
        {/each}

        {#if !composer && annotations.length === 0 && !error}
          <p class="AnnotationSheet__empty">暂无批注</p>
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .AnnotationSheetBackdrop {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: flex;
    align-items: flex-end;
    background-color: rgb(0 0 0 / 0.35);
  }

  .AnnotationSheet {
    display: flex;
    flex-direction: column;
    width: 100%;
    max-height: 75vh;
    border-top-left-radius: var(--radius-lg, 0.75rem);
    border-top-right-radius: var(--radius-lg, 0.75rem);
    border-top: 1px solid var(--border);
    background-color: var(--background);
    color: var(--foreground);
    box-shadow: 0 -4px 24px rgb(0 0 0 / 0.16);
  }

  .AnnotationSheet__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-3, 0.75rem) var(--space-4, 1rem);
    border-bottom: 1px solid var(--border);
    flex-shrink: 0;
  }

  .AnnotationSheet__title {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5, 0.375rem);
    font-size: var(--text-sm, 0.875rem);
    font-weight: 600;
  }

  .AnnotationSheet__count {
    padding: 0 0.375rem;
    border-radius: 9999px;
    background-color: var(--muted);
    color: var(--foreground);
    font-size: 0.7rem;
  }

  .AnnotationSheet__actions {
    display: flex;
    align-items: center;
    gap: var(--space-1-5, 0.375rem);
  }

  :global(.AnnotationSheet__whole-btn) {
    height: 1.75rem;
    padding-inline: var(--space-2, 0.5rem);
    font-size: var(--text-xs, 0.75rem);
    gap: var(--space-1, 0.25rem);
  }

  .AnnotationSheet__close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    border: none;
    border-radius: var(--radius-sm, 0.25rem);
    background: transparent;
    color: var(--muted-foreground);
    cursor: pointer;
  }

  .AnnotationSheet__body {
    display: flex;
    flex-direction: column;
    gap: var(--space-2, 0.5rem);
    overflow-y: auto;
    padding: var(--space-3, 0.75rem) var(--space-4, 1rem) var(--space-6, 1.5rem);
  }

  .AnnotationSheet__notice {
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
    font-size: var(--text-xs, 0.75rem);
  }

  .AnnotationSheet__notice-close {
    border: none;
    background: transparent;
    color: var(--muted-foreground);
    cursor: pointer;
    padding: 0;
  }

  .AnnotationSheet__error {
    margin: 0;
    font-size: var(--text-xs, 0.75rem);
    color: var(--destructive);
  }

  .AnnotationSheet__empty {
    margin: 0;
    font-size: var(--text-xs, 0.75rem);
    color: var(--muted-foreground);
  }
</style>
