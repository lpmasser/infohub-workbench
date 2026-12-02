<script lang="ts">
  import { format_annotation_time } from "$lib/features/annotation/domain/annotation";
  import type { DocumentAnnotation } from "$lib/features/annotation/types/annotation";

  interface Props {
    annotation: DocumentAnnotation;
    active: boolean;
    deleting: boolean;
    delete_error: string | null;
    is_locally_anchored?: boolean;
    show_quote?: boolean;
    on_select: () => void;
    on_delete: () => void;
  }

  let {
    annotation,
    active,
    deleting,
    delete_error,
    is_locally_anchored = false,
    show_quote = false,
    on_select,
    on_delete,
  }: Props = $props();

  const is_missing = $derived(
    annotation.state === "missing" && !is_locally_anchored,
  );
  const is_ambiguous = $derived(annotation.state === "ambiguous");
  const is_whole = $derived(annotation.state === "whole");
  const display_quote = $derived(
    annotation.quote !== null &&
      (is_missing || is_ambiguous || show_quote) &&
      annotation.quote.length > 0,
  );
  const formatted_time = $derived(format_annotation_time(annotation.created));
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role -->
<article
  class="AnnotationCard"
  class:AnnotationCard--active={active}
  class:AnnotationCard--missing={is_missing}
  data-annotation-card={annotation.id}
  data-annotation-state={annotation.state}
  data-active={active ? "true" : "false"}
  role="button"
  tabindex="0"
  onclick={on_select}
  onkeydown={(event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      on_select();
    }
  }}
>
  <header class="AnnotationCard__header">
    <div class="AnnotationCard__meta">
      <span class="AnnotationCard__author">{annotation.author}</span>
      <time
        class="AnnotationCard__time"
        datetime={annotation.created}
        title={annotation.created}
      >
        {formatted_time}
      </time>
    </div>
    {#if annotation.deletable}
      <button
        type="button"
        class="AnnotationCard__delete"
        disabled={deleting}
        onclick={(event) => {
          event.stopPropagation();
          on_delete();
        }}
        aria-label="删除批注"
      >
        {deleting ? "删除中…" : "删除"}
      </button>
    {/if}
  </header>

  {#if is_whole}
    <div class="AnnotationCard__badges">
      <span class="AnnotationCard__badge">整篇</span>
    </div>
  {:else if is_missing}
    <div class="AnnotationCard__badges">
      <span class="AnnotationCard__badge AnnotationCard__badge--missing">
        原文已找不到
      </span>
    </div>
  {:else if is_ambiguous}
    <div class="AnnotationCard__badges">
      <span class="AnnotationCard__badge">多处匹配</span>
    </div>
  {/if}

  {#if display_quote}
    <blockquote class="AnnotationCard__quote">{annotation.quote}</blockquote>
  {/if}

  <p class="AnnotationCard__content">{annotation.content}</p>

  {#if delete_error}
    <p class="AnnotationCard__error" role="alert">{delete_error}</p>
  {/if}
</article>

<style>
  .AnnotationCard {
    display: flex;
    flex-direction: column;
    gap: var(--space-1-5, 0.375rem);
    padding: var(--space-2-5, 0.625rem) var(--space-3, 0.75rem);
    border: 1px solid var(--border);
    border-left: 3px solid
      color-mix(in oklch, var(--warning, #d97706) 75%, transparent);
    border-radius: var(--radius-md, 0.375rem);
    background-color: var(--card);
    color: var(--card-foreground);
    font-size: var(--text-xs, 0.75rem);
    line-height: 1.5;
    cursor: pointer;
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
    transition:
      border-color var(--duration-fast) var(--ease-default),
      box-shadow var(--duration-fast) var(--ease-default),
      background-color var(--duration-fast) var(--ease-default);
  }

  .AnnotationCard:hover {
    border-color: var(--ring);
    border-left-color: var(--warning, #d97706);
  }

  .AnnotationCard:focus-visible {
    outline: 2px solid var(--focus-ring, var(--ring));
    outline-offset: 1px;
  }

  .AnnotationCard--active {
    border-color: var(--warning, #d97706);
    border-left-color: var(--warning, #d97706);
    background-color: color-mix(
      in oklch,
      var(--warning, #f59e0b) 16%,
      var(--card)
    );
    box-shadow: 0 2px 10px rgb(0 0 0 / 0.14);
  }

  .AnnotationCard--missing {
    border-left-color: var(--muted-foreground);
  }

  .AnnotationCard__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2, 0.5rem);
  }

  .AnnotationCard__meta {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: var(--space-1-5, 0.375rem);
    min-width: 0;
  }

  .AnnotationCard__author {
    font-weight: 600;
    color: var(--foreground);
  }

  .AnnotationCard__time {
    color: var(--muted-foreground);
    font-size: 0.7rem;
  }

  .AnnotationCard__delete {
    flex-shrink: 0;
    border: none;
    background: transparent;
    padding: 0 var(--space-1, 0.25rem);
    font: inherit;
    font-size: 0.7rem;
    color: var(--muted-foreground);
    cursor: pointer;
    border-radius: var(--radius-sm, 0.25rem);
  }

  .AnnotationCard__delete:hover:not(:disabled) {
    color: var(--destructive);
    background-color: var(--muted);
  }

  .AnnotationCard__delete:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  .AnnotationCard__badges {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1, 0.25rem);
  }

  .AnnotationCard__badge {
    display: inline-flex;
    align-items: center;
    padding: 0.0625rem 0.375rem;
    border-radius: var(--radius-sm, 0.25rem);
    background-color: var(--muted);
    color: var(--muted-foreground);
    font-size: 0.6875rem;
    font-weight: 500;
  }

  .AnnotationCard__badge--missing {
    background-color: color-mix(in oklch, var(--destructive) 12%, transparent);
    color: var(--destructive);
  }

  .AnnotationCard__quote {
    margin: 0;
    padding: var(--space-1, 0.25rem) var(--space-2, 0.5rem);
    border-left: 2px solid var(--border);
    background-color: color-mix(in oklch, var(--muted) 55%, transparent);
    color: var(--muted-foreground);
    font-size: 0.7rem;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    display: -webkit-box;
    line-clamp: 3;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .AnnotationCard__content {
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    color: var(--foreground);
  }

  .AnnotationCard__error {
    margin: 0;
    color: var(--destructive);
    font-size: 0.7rem;
  }
</style>
