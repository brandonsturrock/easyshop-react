const SESSION_KEY = "easyshop.sessionId";

/**
 * The browser session id sent as `x-easyshop-session` on every API call.
 * Generated once on first load and kept in localStorage, so cart and auth
 * state survive a reload — cart-service and auth-service key their in-memory
 * maps off this value (BUILD-PLAN §7).
 */
export function getSessionId(): string {
  try {
    const existing = window.localStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const created = crypto.randomUUID();
    window.localStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    // Private-mode browsers can throw on localStorage access. A per-tab id is
    // still better than no session header at all.
    return fallbackSessionId();
  }
}

let memorySessionId: string | undefined;
function fallbackSessionId(): string {
  if (!memorySessionId) memorySessionId = crypto.randomUUID();
  return memorySessionId;
}

const TOKEN_KEY = "easyshop.authToken";

export function getAuthToken(): string | undefined {
  try {
    return window.localStorage.getItem(TOKEN_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function setAuthToken(token: string | undefined): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore — the session header still identifies the shopper
  }
}
