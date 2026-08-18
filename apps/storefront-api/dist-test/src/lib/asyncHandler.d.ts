import type { NextFunction, Request, RequestHandler, Response } from "express";
/**
 * Wraps an async Express handler so a rejected promise is forwarded to
 * `next()` (and therefore to the central error handler) instead of being
 * swallowed. Express 4 does not do this automatically.
 */
export declare function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<void>): RequestHandler;
