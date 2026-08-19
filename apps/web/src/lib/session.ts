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
    const created = newSessionId();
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
  if (!memorySessionId) memorySessionId = newSessionId();
  return memorySessionId;
}

/**
 * crypto.randomUUID() only exists in a SECURE CONTEXT. The demo is served over
 * plain http:// from a VM, where it is undefined — and every API call would
 * then throw before it is made, leaving the whole SPA in an error state. It
 * works on localhost only because browsers treat localhost as secure, which is
 * exactly why this was invisible in local testing.
 */
function newSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return `s-${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 14)}`;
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
