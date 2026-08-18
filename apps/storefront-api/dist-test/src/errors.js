"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notFound = notFound;
exports.errorHandler = errorHandler;
const shared_1 = require("@easyshop/shared");
const logger = (0, shared_1.createLogger)("storefront-api");
const CONNECTION_ERROR_CODES = new Set([
    "ECONNREFUSED",
    "ENOTFOUND",
    "ECONNRESET",
    "EHOSTUNREACH",
    "ETIMEDOUT",
]);
/** 404 handler for any /api/* path that matched no route. */
function notFound(req, res) {
    const err = {
        code: "not_found",
        message: `No route for ${req.method} ${req.originalUrl}`,
        status: 404,
    };
    res.status(404).json(err);
}
/**
 * Central Express error handler.
 *
 * - `ServiceError` (thrown by `serviceFetch` on a non-2xx downstream
 *   response) is re-emitted with the downstream's own status, unchanged —
 *   a 402/401/404/503 from a downstream service reaches the browser as
 *   that same status, never collapsed into 500.
 * - Connection failures and timeouts become 502 `upstream_unavailable`.
 * - Anything else becomes 500 `internal_error` with no stack leaked.
 * - Every non-2xx is logged with the route, downstream service, and status.
 */
function errorHandler(err, req, res, _next) {
    const service = err?.service;
    if (err instanceof shared_1.ServiceError) {
        const apiErr = toApiError(err);
        logger.warn("downstream error", {
            route: req.originalUrl,
            method: req.method,
            service,
            status: apiErr.status,
        });
        res.status(apiErr.status).json(apiErr);
        return;
    }
    if (isConnectionFailure(err)) {
        const apiErr = {
            code: "upstream_unavailable",
            message: "An upstream service is unavailable",
            status: 502,
        };
        logger.error("upstream unavailable", {
            route: req.originalUrl,
            method: req.method,
            service,
            status: apiErr.status,
            error: err instanceof Error ? err.message : String(err),
        });
        res.status(502).json(apiErr);
        return;
    }
    const apiErr = {
        code: "internal_error",
        message: "Internal server error",
        status: 500,
    };
    logger.error("unhandled error", {
        route: req.originalUrl,
        method: req.method,
        service,
        status: 500,
        error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json(apiErr);
}
function toApiError(err) {
    const body = err.body;
    let code = "downstream_error";
    let message = err.message;
    if (body && typeof body === "object") {
        const b = body;
        if (typeof b.code === "string")
            code = b.code;
        if (typeof b.message === "string")
            message = b.message;
    }
    return { code, message, status: err.status };
}
function isConnectionFailure(err) {
    if (!(err instanceof Error))
        return false;
    if (err.name === "AbortError")
        return true;
    const code = err.code;
    if (code && CONNECTION_ERROR_CODES.has(code))
        return true;
    const cause = err.cause;
    if (cause instanceof Error) {
        const causeCode = cause.code;
        if (causeCode && CONNECTION_ERROR_CODES.has(causeCode))
            return true;
    }
    return false;
}
//# sourceMappingURL=errors.js.map