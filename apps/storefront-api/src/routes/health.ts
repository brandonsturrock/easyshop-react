import type { Request, Response } from "express";

/**
 * No artificial latency, ever — mounted before the /api latency middleware.
 * Docker health checks and the acceptance script hit this directly.
 */
export function healthHandler(_req: Request, res: Response): void {
  res.json({
    status: "ok",
    service: "storefront-api",
    uptime: process.uptime(),
  });
}
