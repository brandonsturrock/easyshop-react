"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ServiceError = void 0;
exports.propagateHeaders = propagateHeaders;
exports.serviceFetch = serviceFetch;
/**
 * The only sanctioned way for one EasyShop service to call another.
 * Wraps the built-in fetch with JSON in/out, a typed error on non-2xx
 * responses, and a configurable timeout via AbortController.
 */
const DEFAULT_TIMEOUT_MS = 30_000;
/** Headers that must be forwarded verbatim so Dynatrace can stitch traces. */
const FORWARDED_HEADERS = ["x-easyshop-session", "traceparent", "tracestate"];
/**
 * Thrown by `serviceFetch` when a downstream call returns a non-2xx status.
 * Carries the HTTP status and the parsed response body (JSON if possible,
 * otherwise the raw text) so callers can decide how to translate it.
 */
class ServiceError extends Error {
    status;
    body;
    constructor(status, message, body) {
        super(message);
        this.name = "ServiceError";
        this.status = status;
        this.body = body;
    }
}
exports.ServiceError = ServiceError;
/**
 * Builds the header set that must be propagated from an inbound request to
 * any outbound service call: the session header, W3C trace context headers,
 * and any `x-dynatrace*` header OneAgent has attached to the inbound request.
 */
function propagateHeaders(req) {
    const out = {};
    for (const name of FORWARDED_HEADERS) {
        const value = req.headers[name];
        if (typeof value === "string") {
            out[name] = value;
        }
    }
    for (const [name, value] of Object.entries(req.headers)) {
        if (name.toLowerCase().startsWith("x-dynatrace") && typeof value === "string") {
            out[name] = value;
        }
    }
    return out;
}
/**
 * Performs a JSON HTTP call to another EasyShop service.
 * - Serializes `opts.body` as JSON and sets `content-type: application/json`
 *   when present.
 * - Parses the response body as JSON.
 * - Throws `ServiceError` on any non-2xx response.
 * - Aborts the request after `opts.timeoutMs` (default 30000ms).
 */
async function serviceFetch(url, opts = {}) {
    const { method = "GET", headers = {}, body, timeoutMs = DEFAULT_TIMEOUT_MS } = opts;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const requestHeaders = { ...headers };
    let requestBody;
    if (body !== undefined) {
        requestHeaders["content-type"] = "application/json";
        requestBody = JSON.stringify(body);
    }
    try {
        const response = await fetch(url, {
            method,
            headers: requestHeaders,
            body: requestBody,
            signal: controller.signal,
        });
        const text = await response.text();
        let parsed = undefined;
        if (text.length > 0) {
            try {
                parsed = JSON.parse(text);
            }
            catch {
                parsed = text;
            }
        }
        if (!response.ok) {
            const message = parsed && typeof parsed === "object" && "message" in parsed
                ? String(parsed.message)
                : `Request to ${url} failed with status ${response.status}`;
            throw new ServiceError(response.status, message, parsed);
        }
        return parsed;
    }
    finally {
        clearTimeout(timer);
    }
}
//# sourceMappingURL=http.js.map