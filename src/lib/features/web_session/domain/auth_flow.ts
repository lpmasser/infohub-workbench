// OAuth addresses and the transient parameters in the address bar: authError,
// which the backend adds when a full-page sign-in fails, and signedOut, which
// the page adds after signing out. Either one keeps the page on the sign-in
// panel instead of going straight to the platform.

const SIGNED_OUT = "signedOut";

export function auth_error_message(error: string): string {
  if (error === "not_member")
    return "你的账号没有这个库的权限，请联系管理员加为项目成员";
  if (error === "denied") return "已取消授权";
  return "登录失败，请重试";
}

function path_query_hash(url: URL): string {
  return `${url.pathname}${url.search}${url.hash}`;
}

export function strip_sign_in_params(url: URL): {
  error: string | null;
  signed_out: boolean;
  path: string;
} {
  const error = url.searchParams.get("authError");
  const signed_out = url.searchParams.has(SIGNED_OUT);
  if (error === null && !signed_out)
    return { error, signed_out, path: path_query_hash(url) };
  const clean = new URL(url.href);
  clean.searchParams.delete("authError");
  clean.searchParams.delete(SIGNED_OUT);
  return { error, signed_out, path: path_query_hash(clean) };
}

export function current_return_path(url: URL): string {
  return strip_sign_in_params(url).path;
}

export function signed_out_path(): string {
  return `/?${SIGNED_OUT}=1`;
}

export function auth_start_path(return_path: string): string {
  const params = new URLSearchParams({ return: return_path });
  return `/api/auth/start?${params.toString()}`;
}

export function popup_auth_start_path(): string {
  return "/api/auth/start?popup=1";
}
