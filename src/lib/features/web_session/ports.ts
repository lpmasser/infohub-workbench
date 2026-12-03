export type WebSessionInfo = {
  username: string;
  expires_at: string;
};

export type WebAuthProvider = {
  label: string;
};

export type WebAuthResult = { ok: true } | { ok: false; error: string };

export interface WebSessionPort {
  // null when the browser has no valid session.
  current(): Promise<WebSessionInfo | null>;
  auth_provider(): Promise<WebAuthProvider>;
  begin_login(return_path: string): void;
  // False when the browser blocked the popup.
  open_login_popup(): boolean;
  on_auth_result(listener: (result: WebAuthResult) => void): () => void;
  logout(): Promise<void>;
  // Any request rejected for a missing or expired session.
  on_signed_out(listener: () => void): () => void;
}
