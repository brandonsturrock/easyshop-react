import type { NextFunction, Request, Response } from "express";
/** 404 handler for any /api/* path that matched no route. */
export declare function notFound(req: Request, res: Response): void;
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
export declare function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void;
