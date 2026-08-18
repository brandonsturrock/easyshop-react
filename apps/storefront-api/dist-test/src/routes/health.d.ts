import type { Request, Response } from "express";
/**
 * No artificial latency, ever — mounted before the /api latency middleware.
 * Docker health checks and the acceptance script hit this directly.
 */
export declare function healthHandler(_req: Request, res: Response): void;
