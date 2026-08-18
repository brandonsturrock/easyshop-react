import type { NextFunction, Request, Response } from "express";
import { createLogger, ServiceError, type ApiError } from "@easyshop/shared";
import type { DownstreamTag } from "./lib/downstream.js";

const logger = createLogger("storefront-api");

const CONNECTION_ERROR_CODES = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "ECONNRESET",
  "EHOSTUNREACH",
  "ETIMEDOUT",
]);

/** 404 handler for any /api/* path that matched no route. */
export function notFound(req: Request, res: Response): void {
  const err: ApiError = {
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
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const service = (err as DownstreamTag | undefined)?.service;

  if (err instanceof ServiceError) {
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
    const apiErr: ApiError = {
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

  const apiErr: ApiError = {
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

function toApiError(err: ServiceError): ApiError {
  const body = err.body;
  let code = "downstream_error";
  let message = err.message;

  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    if (typeof b.code === "string") code = b.code;
    if (typeof b.message === "string") message = b.message;
  }

  return { code, message, status: err.status };
}

function isConnectionFailure(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  if (err.name === "AbortError") return true;

  const code = (err as NodeJS.ErrnoException).code;
  if (code && CONNECTION_ERROR_CODES.has(code)) return true;

  const cause = (err as { cause?: unknown }).cause;
  if (cause instanceof Error) {
    const causeCode = (cause as NodeJS.ErrnoException).code;
    if (causeCode && CONNECTION_ERROR_CODES.has(causeCode)) return true;
  }

  return false;
}
