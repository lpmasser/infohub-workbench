import type {
  WebAuthProvider,
  WebAuthResult,
  WebSessionInfo,
  WebSessionPort,
} from "$lib/features/web_session/ports";
import {
  auth_start_path,
  popup_auth_start_path,
} from "$lib/features/web_session/domain/auth_flow";
import { WebApiError, type WebApi } from "$lib/shared/adapters/web/web_api";
import type { WebEvents } from "$lib/shared/adapters/web/web_events";

type SessionResponse = { version: 1; username: string; expiresAt: string };
type AuthResponse = { version: 1; label: string };

function to_info(response: SessionResponse): WebSessionInfo {
  return { username: response.username, expires_at: response.expiresAt };
}

function to_provider(response: AuthResponse): WebAuthProvider {
  return { label: response.label };
}

function auth_result(data: unknown): WebAuthResult | null {
  if (typeof data !== "object" || data === null) return null;
  const value = data as { type?: unknown; ok?: unknown; error?: unknown };
  if (value.type !== "infohub-auth") return null;
  if (value.ok === true) return { ok: true };
  if (value.ok === false) {
    return {
      ok: false,
      error: typeof value.error === "string" ? value.error : "failed",
    };
  }
  return null;
}

export function create_web_session_adapter(
  api: WebApi,
  events: WebEvents,
): WebSessionPort {
  return {
    async current() {
      try {
        return to_info(await api.get_json<SessionResponse>("/api/session", 1));
      } catch (error) {
        if (error instanceof WebApiError && error.status === 401) return null;
        throw error;
      }
    },
    async auth_provider() {
      return to_provider(await api.get_json<AuthResponse>("/api/auth", 1));
    },
    begin_login(return_path) {
      window.location.assign(auth_start_path(return_path));
    },
    open_login_popup() {
      return (
        window.open(
          popup_auth_start_path(),
          "infohub-auth",
          "width=680,height=780",
        ) !== null
      );
    },
    on_auth_result(listener) {
      const handle = (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        const result = auth_result(event.data);
        if (!result) return;
        if (result.ok) events.resume();
        listener(result);
      };
      window.addEventListener("message", handle);
      return () => {
        window.removeEventListener("message", handle);
      };
    },
    async logout() {
      events.close();
      await api.post_json("/api/logout", 1, {});
    },
    on_signed_out: (listener) => api.on_unauthenticated(listener),
  };
}
