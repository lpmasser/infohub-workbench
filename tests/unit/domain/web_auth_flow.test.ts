import { describe, expect, it } from "vitest";
import {
  auth_error_message,
  auth_start_path,
  current_return_path,
  popup_auth_start_path,
  signed_out_path,
  strip_sign_in_params,
} from "$lib/features/web_session";

describe("web auth flow", () => {
  it("builds the full-page sign-in redirect with the current in-site path as return", () => {
    const return_path = "/o/work_item-86047740?source=main#标题";
    const [path, query] = auth_start_path(return_path).split("?");
    expect(path).toBe("/api/auth/start");
    expect(new URLSearchParams(query).get("return")).toBe(return_path);
  });

  it("builds the popup sign-in redirect without a return path", () => {
    expect(popup_auth_start_path()).toBe("/api/auth/start?popup=1");
  });

  it("removes authError while keeping the deep link, source query and heading", () => {
    const stripped = strip_sign_in_params(
      new URL(
        "https://infohub.example/o/work_item-1?source=main&authError=denied#标题",
      ),
    );
    expect(stripped).toEqual({
      error: "denied",
      signed_out: false,
      path: "/o/work_item-1?source=main#%E6%A0%87%E9%A2%98",
    });
  });

  it("recognizes the signed-out landing page and cleans its address", () => {
    expect(
      strip_sign_in_params(
        new URL("https://infohub.example" + signed_out_path()),
      ),
    ).toEqual({ error: null, signed_out: true, path: "/" });
  });

  it("leaves an address without sign-in parameters untouched", () => {
    expect(
      strip_sign_in_params(
        new URL("https://infohub.example/f/a%20b.md?source=main"),
      ),
    ).toEqual({
      error: null,
      signed_out: false,
      path: "/f/a%20b.md?source=main",
    });
  });

  it("uses the cleaned address as the OAuth return path", () => {
    expect(
      current_return_path(
        new URL("https://infohub.example/f/docs/a.md?authError=failed"),
      ),
    ).toBe("/f/docs/a.md");
  });

  it("maps every sign-in failure to the user-visible reason", () => {
    expect(auth_error_message("not_member")).toBe(
      "你的账号没有这个库的权限，请联系管理员加为项目成员",
    );
    expect(auth_error_message("denied")).toBe("已取消授权");
    expect(auth_error_message("failed")).toBe("登录失败，请重试");
    expect(auth_error_message("unknown")).toBe("登录失败，请重试");
  });
});
