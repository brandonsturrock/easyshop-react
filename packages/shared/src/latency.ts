import type { NextFunction, Request, RequestHandler, Response } from "express";

/**
 * Configuration for a truncated-normal latency distribution, in milliseconds.
 */
export interface LatencyConfig {
  mean: number;
  stdDev: number;
  min: number;
  max: number;
}

/**
 * Samples a delay (in ms) from a normal distribution using the Box-Muller
 * transform, clamped to [min, max]. Pure and synchronous.
 */
export function normalDelay(meanMs: number, stdDevMs: number, min: number, max: number): number {
  // Box-Muller transform: two uniform(0,1) samples -> one standard normal sample.
  // u1 must be > 0 to avoid Math.log(0) = -Infinity.
  const u1 = Math.max(Number.EPSILON, Math.random());
  const u2 = Math.random();
  const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);

  const sample = meanMs + z0 * stdDevMs;
  return Math.min(max, Math.max(min, sample));
}

/**
 * Resolves after the given number of milliseconds.
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Reads a LatencyConfig from environment variables named
 * `${prefix}_MEAN`, `${prefix}_STDDEV`, `${prefix}_MIN`, `${prefix}_MAX`,
 * falling back to `defaults` for any variable that is unset or unparsable.
 *
 * Example: latencyFromEnv("LAT_CATALOG_LIST", { mean: 90, stdDev: 30, min: 40, max: 220 })
 * reads LAT_CATALOG_LIST_MEAN, LAT_CATALOG_LIST_STDDEV, LAT_CATALOG_LIST_MIN, LAT_CATALOG_LIST_MAX.
 */
export function latencyFromEnv(prefix: string, defaults: LatencyConfig): LatencyConfig {
  const readNumber = (suffix: string, fallback: number): number => {
    const raw = process.env[`${prefix}_${suffix}`];
    if (raw === undefined || raw === "") {
      return fallback;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  return {
    mean: readNumber("MEAN", defaults.mean),
    stdDev: readNumber("STDDEV", defaults.stdDev),
    min: readNumber("MIN", defaults.min),
    max: readNumber("MAX", defaults.max),
  };
}

/**
 * Express middleware that awaits a sampled delay (per `cfg`) before calling
 * next(). Intended to sit in front of route handlers that should simulate
 * realistic downstream latency.
 */
export function latencyMiddleware(cfg: LatencyConfig): RequestHandler {
  return function delayMiddleware(_req: Request, _res: Response, next: NextFunction): void {
    const delayMs = normalDelay(cfg.mean, cfg.stdDev, cfg.min, cfg.max);
    sleep(delayMs).then(() => next(), next);
  };
}
