<script lang="ts">
  import { onMount } from "svelte";
  import AppRoot from "$lib/app/bootstrap/ui/app_root.svelte";
  import { create_prod_ports } from "$lib/app/create_prod_ports";
  import {
    auth_error_message,
    current_return_path,
    LoginPanel,
    signed_out_path,
    strip_sign_in_params,
    type WebAuthProvider,
  } from "$lib/features/web_session";
  import { error_message } from "$lib/shared/utils/error_message";

  const { ports, session } = create_prod_ports();

  let status = $state<"checking" | "signed_out" | "signed_in" | "error">(
    "checking",
  );
  // An expired session covers the app instead of unmounting it, so open
  // tabs and unsaved text survive signing in again.
  let expired = $state(false);
  let error = $state<string | null>(null);
  let username = $state<string | null>(null);
  let provider = $state<WebAuthProvider | null>(null);
  let sign_in_error = $state<string | null>(null);
  let popup_error = $state<string | null>(null);
  let popup_blocked = $state(false);
  let expired_provider_failed = $state(false);
  // Opening the site signed out goes straight to the platform, which comes
  // back at once while the browser is signed in there. After a failed sign-in
  // (it would loop) or signing out, stay on the panel instead.
  let manual_sign_in = false;

  let popup_message = $derived(
    popup_blocked
      ? "浏览器拦住了登录弹窗。请允许本站弹窗后再点。"
      : popup_error,
  );

  async function check_session() {
    status = "checking";
    error = null;
    try {
      const info = await session.current();
      if (info) {
        username = info.username;
        status = "signed_in";
        return;
      }
      if (!manual_sign_in) {
        start_full_login();
        return;
      }
      provider = await session.auth_provider();
      status = "signed_out";
    } catch (failure: unknown) {
      error = error_message(failure);
      status = "error";
    }
  }

  async function load_expired_provider() {
    if (provider) return;
    expired_provider_failed = false;
    try {
      provider = await session.auth_provider();
    } catch (failure: unknown) {
      expired_provider_failed = true;
      popup_error = `无法获取登录方式：${error_message(failure)}`;
    }
  }

  function prepare_expired_login() {
    popup_error = null;
    popup_blocked = false;
    void load_expired_provider();
  }

  function start_full_login() {
    session.begin_login(current_return_path(ports.location.current()));
  }

  function start_popup_login() {
    popup_error = null;
    popup_blocked = !session.open_login_popup();
  }

  function retry_expired_provider() {
    popup_error = null;
    void load_expired_provider();
  }

  onMount(() => {
    const stripped = strip_sign_in_params(ports.location.current());
    manual_sign_in = stripped.error !== null || stripped.signed_out;
    if (stripped.error !== null)
      sign_in_error = auth_error_message(stripped.error);
    if (manual_sign_in) ports.location.replace_initial(stripped.path);

    const stop_signed_out = session.on_signed_out(() => {
      if (status === "signed_in" && !expired) {
        expired = true;
        prepare_expired_login();
      } else if (status !== "checking" && status !== "signed_in") {
        status = "signed_out";
      }
    });
    const stop_auth_result = session.on_auth_result((result) => {
      if (!expired) return;
      if (result.ok) {
        expired = false;
        popup_error = null;
        popup_blocked = false;
      } else {
        popup_error = auth_error_message(result.error);
      }
    });
    void check_session();
    return () => {
      stop_signed_out();
      stop_auth_result();
    };
  });

  async function sign_out() {
    await session.logout();
    // A fresh page drops every in-memory snapshot of the old session.
    window.location.assign(signed_out_path());
  }
</script>

{#if status === "signed_in" && username}
  <AppRoot {ports} {sign_out} {username} />
{/if}

{#if expired}
  <!-- A modal <dialog> makes the rest of the page inert, including any app
       dialog that would otherwise keep focus to itself. -->
  <dialog
    class="WebRoot__expired"
    {@attach (dialog) => dialog.showModal()}
    oncancel={(event) => event.preventDefault()}
  >
    <LoginPanel
      title="InfoHub"
      label={provider?.label ?? null}
      message="登录已过期。重新登录后继续，未保存的内容仍在页面上。"
      error={popup_message}
      on_login={start_popup_login}
      on_retry_provider={expired_provider_failed
        ? retry_expired_provider
        : null}
    />
  </dialog>
{:else if status === "signed_out"}
  <div class="WebRoot__gate">
    <LoginPanel
      title="InfoHub"
      label={provider?.label ?? null}
      error={sign_in_error}
      on_login={start_full_login}
    />
  </div>
{:else if status === "checking"}
  <div class="WebRoot__gate"><p class="WebRoot__note">正在连接…</p></div>
{:else if status === "error"}
  <div class="WebRoot__gate">
    <div class="WebRoot__note" role="alert">
      <p>无法连接 InfoHub：{error}</p>
      <button type="button" class="WebRoot__retry" onclick={check_session}
        >重试</button
      >
    </div>
  </div>
{/if}

<style>
  .WebRoot__gate {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100dvh;
    padding: var(--space-4);
    background-color: var(--background);
  }

  .WebRoot__expired {
    /* An open app dialog disables pointer events on body. */
    pointer-events: auto;
    margin: auto;
    width: 22rem;
    max-width: calc(100vw - 2rem);
    padding: 0;
    border: none;
    background: transparent;
  }

  .WebRoot__expired::backdrop {
    background-color: color-mix(in oklab, var(--background) 85%, transparent);
  }

  .WebRoot__note {
    color: var(--muted-foreground);
    font-size: 0.875rem;
  }

  .WebRoot__retry {
    margin-top: var(--space-2);
    text-decoration: underline;
  }
</style>
