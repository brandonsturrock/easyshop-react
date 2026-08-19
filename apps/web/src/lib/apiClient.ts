import type { ApiError } from "@easyshop/shared";
import { getAuthToken, getSessionId } from "./session";

/**
 * The single door to the backend. Components never call fetch directly
 * (BUILD-PLAN §6) — they go through a feature `api.ts`, which goes through here.
 *
 * Responsibilities: the `x-easyshop-session` header, the bearer token when the
 * shopper is logged in, JSON in/out, and one normalized error type.
 */

const BASE_URL = "/api";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, signal } = opts;

  const headers: Record<string, string> = { "x-easyshop-session": getSessionId() };
  const token = getAuthToken();
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiClientError(0, "network_error", "Cannot reach EasyShop right now.");
  }

  const text = await response.text();
  const parsed: unknown = text.length > 0 ? safeJsonParse(text) : undefined;

  if (!response.ok) {
    throw toClientError(response.status, parsed);
  }

  return parsed as T;
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => apiRequest<T>(path, { signal }),
  post: <T>(path: string, body?: unknown, signal?: AbortSignal) =>
    apiRequest<T>(path, { method: "POST", body, signal }),
  patch: <T>(path: string, body?: unknown, signal?: AbortSignal) =>
    apiRequest<T>(path, { method: "PATCH", body, signal }),
  delete: <T>(path: string, signal?: AbortSignal) =>
    apiRequest<T>(path, { method: "DELETE", signal }),
};

/** Builds a query string from defined values only. */
export function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function toClientError(status: number, parsed: unknown): ApiClientError {
  if (parsed && typeof parsed === "object") {
    const body = parsed as Partial<ApiError>;
    if (typeof body.message === "string") {
      return new ApiClientError(status, body.code ?? "error", body.message);
    }
  }
  return new ApiClientError(status, "error", `Request failed (${status}).`);
}
