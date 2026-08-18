import type { Request } from "express";
/**
 * Rebuilds a query string from `req.query`, forwarding only string/array-of-
 * string values (Express's ParsedQs allows nested objects we never expect
 * here). If `allow` is given, only those keys are forwarded.
 */
export declare function forwardQuery(query: Request["query"], allow?: readonly string[]): string;
