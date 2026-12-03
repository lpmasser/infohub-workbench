// OAuth addresses and the transient authError the backend puts in the
// address bar when a full-page sign-in fails.

export function auth_error_message(error: string): string {
  if (error === "not_member")
    return "你的账号没有这个库的权限，请联系管理员加为项目成员";
  if (error === "denied") return "已取消授权";
  return "登录失败，请重试";
}

function path_query_hash(url: URL): string {
  return `${url.pathname}${url.search}${url.hash}`;
}

export function strip_auth_error(url: URL): {
  error: string | null;
  path: string;
} {
  const error = url.searchParams.get("authError");
  if (error === null) return { error: null, path: path_query_hash(url) };
  const clean = new URL(url.href);
  clean.searchParams.delete("authError");
  return { error, path: path_query_hash(clean) };
}

export function current_return_path(url: URL): string {
  return strip_auth_error(url).path;
}

export function auth_start_path(return_path: string): string {
  const params = new URLSearchParams({ return: return_path });
  return `/api/auth/start?${params.toString()}`;
}

export function popup_auth_start_path(): string {
  return "/api/auth/start?popup=1";
}
