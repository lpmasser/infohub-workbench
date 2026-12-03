<script lang="ts">
  import { Button } from "$lib/components/ui/button";

  type Props = {
    title: string;
    label: string | null;
    message?: string | null;
    error?: string | null;
    on_login: () => void;
    on_retry_provider?: (() => void) | null;
  };

  let {
    title,
    label,
    message = null,
    error = null,
    on_login,
    on_retry_provider = null,
  }: Props = $props();
</script>

<div class="LoginPanel" aria-label="登录 InfoHub">
  <h1 class="LoginPanel__title">{title}</h1>
  {#if message}<p class="LoginPanel__message">{message}</p>{/if}
  {#if error}<p class="LoginPanel__error" role="alert">{error}</p>{/if}
  {#if label}
    <Button type="button" onclick={on_login}>用 {label} 登录</Button>
  {:else if on_retry_provider}
    <Button type="button" variant="outline" onclick={on_retry_provider}
      >重试连接</Button
    >
  {:else}
    <p class="LoginPanel__message">正在获取登录方式…</p>
  {/if}
</div>

<style>
  .LoginPanel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: min(100%, 22rem);
    padding: var(--space-6);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg, 0.5rem);
    background-color: var(--card, var(--background));
    color: var(--foreground);
  }

  .LoginPanel__title {
    font-size: 1.125rem;
    font-weight: 600;
  }

  .LoginPanel__message {
    font-size: 0.875rem;
    color: var(--muted-foreground);
  }

  .LoginPanel__error {
    font-size: 0.875rem;
    color: var(--destructive);
  }
</style>
