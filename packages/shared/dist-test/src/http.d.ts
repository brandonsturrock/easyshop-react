import type { Request } from "express";
/**
 * Thrown by `serviceFetch` when a downstream call returns a non-2xx status.
 * Carries the HTTP status and the parsed response body (JSON if possible,
 * otherwise the raw text) so callers can decide how to translate it.
 */
export declare class ServiceError extends Error {
    readonly status: number;
    readonly body: unknown;
    constructor(status: number, message: string, body: unknown);
}
export interface ServiceFetchOptions {
    method?: string;
    headers?: Record<string, string>;
    body?: unknown;
    timeoutMs?: number;
}
/**
 * Builds the header set that must be propagated from an inbound request to
 * any outbound service call: the session header, W3C trace context headers,
 * and any `x-dynatrace*` header OneAgent has attached to the inbound request.
 */
export declare function propagateHeaders(req: Request): Record<string, string>;
/**
 * Performs a JSON HTTP call to another EasyShop service.
 * - Serializes `opts.body` as JSON and sets `content-type: application/json`
 *   when present.
 * - Parses the response body as JSON.
 * - Throws `ServiceError` on any non-2xx response.
 * - Aborts the request after `opts.timeoutMs` (default 30000ms).
 */
export declare function serviceFetch<T>(url: string, opts?: ServiceFetchOptions): Promise<T>;
