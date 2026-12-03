/** @vitest-environment jsdom */
import { describe, expect, it, vi } from "vitest";
import { create_web_session_adapter } from "$lib/features/web_session";
import { WebApi } from "$lib/shared/adapters/web/web_api";
import { WebEvents } from "$lib/shared/adapters/web/web_events";

function setup(
  respond: (url: string, init?: RequestInit) => Response | Promise<Response>,
) {
  const calls: { url: string; method: string }[] = [];
  const fetch_impl = async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method ?? "GET" });
    return await respond(url, init);
  };
  const api = new WebApi(fetch_impl as typeof fetch);
  const events = new WebEvents(api);
  return {
    adapter: create_web_session_adapter(api, events),
    api,
    events,
    calls,
  };
}

describe("web_session_adapter", () => {
  it("reads the sign-in provider from GET /api/auth", async () => {
    const { adapter, calls } = setup((url) => {
      expect(url).toBe("/api/auth");
      return Response.json({
        version: 1,
        provider: "gitea",
        label: "Gitea",
      });
    });

    await expect(adapter.auth_provider()).resolves.toEqual({
      label: "Gitea",
    });
    expect(calls).toEqual([{ url: "/api/auth", method: "GET" }]);
  });

  it("treats a 401 session response as signed out", async () => {
    const { adapter } = setup(() =>
      Response.json(
        {
          version: 1,
          error: { code: "UNAUTHENTICATED", message: "signed out" },
        },
        { status: 401 },
      ),
    );

    await expect(adapter.current()).resolves.toBeNull();
  });

  it("logs out through POST /api/logout and closes the event stream", async () => {
    const { adapter, events, calls } = setup((url) => {
      expect(url).toBe("/api/logout");
      return Response.json({ version: 1, ok: true });
    });
    const close = vi.spyOn(events, "close");

    await adapter.logout();

    expect(calls).toEqual([{ url: "/api/logout", method: "POST" }]);
    expect(close).toHaveBeenCalledOnce();
  });

  it("opens the popup sign-in address and reports a blocked popup", () => {
    const { adapter } = setup(() => new Response(null, { status: 500 }));
    const open = vi.spyOn(window, "open").mockReturnValue(null);

    expect(adapter.open_login_popup()).toBe(false);
    expect(open).toHaveBeenCalledWith(
      "/api/auth/start?popup=1",
      "infohub-auth",
      "width=680,height=780",
    );
    open.mockRestore();
  });

  it("passes same-origin auth results to the listener and resumes events on success", () => {
    const { adapter, events } = setup(
      () => new Response(null, { status: 500 }),
    );
    const listener = vi.fn();
    const resume = vi.spyOn(events, "resume");
    const stop = adapter.on_auth_result(listener);

    window.dispatchEvent(
      new MessageEvent("message", {
        data: { type: "infohub-auth", ok: true },
        origin: "https://elsewhere.example",
      }),
    );
    expect(listener).not.toHaveBeenCalled();

    window.dispatchEvent(
      new MessageEvent("message", {
        data: { type: "infohub-auth", ok: true },
        origin: window.location.origin,
      }),
    );

    expect(listener).toHaveBeenCalledWith({ ok: true });
    expect(resume).toHaveBeenCalledOnce();
    stop();
  });

  it("passes the failure reason and uses failed when it is missing", () => {
    const { adapter } = setup(() => new Response(null, { status: 500 }));
    const listener = vi.fn();
    const stop = adapter.on_auth_result(listener);

    for (const data of [
      { type: "infohub-auth", ok: false, error: "not_member" },
      { type: "infohub-auth", ok: false },
    ]) {
      window.dispatchEvent(
        new MessageEvent("message", {
          data,
          origin: window.location.origin,
        }),
      );
    }

    expect(listener).toHaveBeenNthCalledWith(1, {
      ok: false,
      error: "not_member",
    });
    expect(listener).toHaveBeenNthCalledWith(2, {
      ok: false,
      error: "failed",
    });
    stop();
  });
});
