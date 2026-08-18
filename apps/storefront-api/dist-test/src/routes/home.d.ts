import type { AppConfig } from "../config.js";
/**
 * Parallel fan-out over catalog-service: merchandising rails and the
 * category list are fetched concurrently with Promise.all. Deliberate —
 * this is the endpoint meant to show up as concurrent spans in the trace.
 */
export declare function homeHandler(config: AppConfig): import("express").RequestHandler<import("express-serve-static-core").ParamsDictionary, any, any, import("qs").ParsedQs, Record<string, any>>;
