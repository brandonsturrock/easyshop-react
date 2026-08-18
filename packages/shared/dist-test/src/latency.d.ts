import type { RequestHandler } from "express";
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
export declare function normalDelay(meanMs: number, stdDevMs: number, min: number, max: number): number;
/**
 * Resolves after the given number of milliseconds.
 */
export declare function sleep(ms: number): Promise<void>;
/**
 * Reads a LatencyConfig from environment variables named
 * `${prefix}_MEAN`, `${prefix}_STDDEV`, `${prefix}_MIN`, `${prefix}_MAX`,
 * falling back to `defaults` for any variable that is unset or unparsable.
 *
 * Example: latencyFromEnv("LAT_CATALOG_LIST", { mean: 90, stdDev: 30, min: 40, max: 220 })
 * reads LAT_CATALOG_LIST_MEAN, LAT_CATALOG_LIST_STDDEV, LAT_CATALOG_LIST_MIN, LAT_CATALOG_LIST_MAX.
 */
export declare function latencyFromEnv(prefix: string, defaults: LatencyConfig): LatencyConfig;
/**
 * Express middleware that awaits a sampled delay (per `cfg`) before calling
 * next(). Intended to sit in front of route handlers that should simulate
 * realistic downstream latency.
 */
export declare function latencyMiddleware(cfg: LatencyConfig): RequestHandler;
