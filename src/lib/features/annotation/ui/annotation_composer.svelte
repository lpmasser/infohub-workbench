<script lang="ts">
  import { onMount } from "svelte";
  import { Button } from "$lib/components/ui/button";
  import type { AnnotationComposerState } from "$lib/features/annotation/types/annotation";

  interface Props {
    composer: AnnotationComposerState;
    on_update: (content: string) => void;
    on_submit: () => void;
    on_cancel: () => void;
  }

  let { composer, on_update, on_submit, on_cancel }: Props = $props();
  let textarea_el = $state<HTMLTextAreaElement | null>(null);

  onMount(() => {
    textarea_el?.focus();
  });
</script>

<form
  class="AnnotationComposer"
  data-annotation-composer={composer.kind}
  onsubmit={(event) => {
    event.preventDefault();
    on_submit();
  }}
>
  <div class="AnnotationComposer__title">
    {composer.kind === "selection" ? "批注选中文字" : "批注整篇文档"}
  </div>

  {#if composer.kind === "selection"}
    <blockquote class="AnnotationComposer__quote">{composer.quote}</blockquote>
  {/if}

  <textarea
    bind:this={textarea_el}
    class="AnnotationComposer__input"
    rows="3"
    value={composer.content}
    disabled={composer.submitting}
    oninput={(event) => on_update(event.currentTarget.value)}
    onkeydown={(event) => {
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        on_submit();
      } else if (event.key === "Escape" && !composer.submitting) {
        event.preventDefault();
        on_cancel();
      }
    }}
    aria-label="批注内容"
    placeholder="输入批注内容…"
  ></textarea>

  {#if composer.error}
    <p class="AnnotationComposer__error" role="alert">{composer.error}</p>
  {/if}

  <div class="AnnotationComposer__actions">
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={composer.submitting}
      onclick={on_cancel}
    >
      取消
    </Button>
    <Button type="submit" size="sm" disabled={composer.submitting}>
      {composer.submitting ? "发布中…" : "发布"}
    </Button>
  </div>
</form>

<style>
  .AnnotationComposer {
    display: flex;
    flex-direction: column;
    gap: var(--space-2, 0.5rem);
    padding: var(--space-2-5, 0.625rem) var(--space-3, 0.75rem);
    border: 1px solid var(--warning, #d97706);
    border-left: 3px solid var(--warning, #d97706);
    border-radius: var(--radius-md, 0.375rem);
    background-color: var(--card);
    color: var(--card-foreground);
    box-shadow: 0 2px 10px rgb(0 0 0 / 0.08);
    font-size: var(--text-xs, 0.75rem);
  }

  .AnnotationComposer__title {
    font-weight: 600;
    color: var(--foreground);
  }

  .AnnotationComposer__quote {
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

  .AnnotationComposer__input {
    width: 100%;
    min-height: 4.5rem;
    resize: vertical;
    padding: var(--space-2, 0.5rem);
    border: 1px solid var(--input);
    border-radius: var(--radius-sm, 0.25rem);
    background-color: var(--background);
    color: var(--foreground);
    font: inherit;
    line-height: 1.5;
  }

  .AnnotationComposer__input:focus {
    outline: 2px solid var(--focus-ring, var(--ring));
    outline-offset: -1px;
  }

  .AnnotationComposer__input:disabled {
    opacity: 0.65;
  }

  .AnnotationComposer__error {
    margin: 0;
    color: var(--destructive);
    font-size: 0.7rem;
  }

  .AnnotationComposer__actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-1-5, 0.375rem);
  }
</style>
