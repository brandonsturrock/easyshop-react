import type { AppConfig } from "../config.js";
/**
 * catalog-service answers /search with a paged ProductListResult; the browser
 * contract is SearchResponse ({ results, total, query } — shared/types.ts).
 * The BFF is where that translation belongs.
 */
export declare function searchHandler(config: AppConfig): import("express").RequestHandler<import("express-serve-static-core").ParamsDictionary, any, any, import("qs").ParsedQs, Record<string, any>>;
