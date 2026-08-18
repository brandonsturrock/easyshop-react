import type { Product, ProductListResult, ProductSort } from "@easyshop/shared";
/**
 * Fully-resolved (all-defaults-applied) list query, after coercion/validation
 * of raw (possibly malformed) query-string input.
 */
export interface ResolvedListQuery {
    sort: ProductSort;
    page: number;
    pageSize: number;
    minPrice?: number;
    maxPrice?: number;
    minRating?: number;
}
/**
 * Parses raw Express query-string values into a fully-defaulted
 * ResolvedListQuery. Invalid values silently fall back to defaults rather
 * than throwing, per the route contract.
 */
export declare function parseListQuery(raw: Record<string, unknown>): ResolvedListQuery;
/**
 * Applies price/rating filters, then sort, then pagination, to a base list
 * of products. `scores` (product id -> relevance score, higher = better),
 * when supplied, drives the `relevance` sort; otherwise `relevance` is a
 * no-op that preserves incoming order.
 */
export declare function buildListResult(base: Product[], query: ResolvedListQuery, scores?: Map<string, number>): ProductListResult;
