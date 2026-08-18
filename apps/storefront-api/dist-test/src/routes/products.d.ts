import type { AppConfig } from "../config.js";
/**
 * Two catalog calls, run in parallel: the product detail and the related
 * products for the same slug. Merged into ProductDetailResponse.
 */
export declare function getProductHandler(config: AppConfig): import("express").RequestHandler<import("express-serve-static-core").ParamsDictionary, any, any, import("qs").ParsedQs, Record<string, any>>;
