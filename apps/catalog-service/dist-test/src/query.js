"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseListQuery = parseListQuery;
exports.buildListResult = buildListResult;
const VALID_SORTS = ["relevance", "price-asc", "price-desc", "rating", "newest"];
const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 48;
function parsePositiveInt(raw, fallback, max) {
    const n = Number(Array.isArray(raw) ? raw[0] : raw);
    if (!Number.isFinite(n) || n < 1 || !Number.isInteger(n)) {
        return fallback;
    }
    return max !== undefined ? Math.min(n, max) : n;
}
function parseOptionalNonNegativeNumber(raw) {
    if (raw === undefined)
        return undefined;
    const n = Number(Array.isArray(raw) ? raw[0] : raw);
    if (!Number.isFinite(n) || n < 0)
        return undefined;
    return n;
}
/**
 * Parses raw Express query-string values into a fully-defaulted
 * ResolvedListQuery. Invalid values silently fall back to defaults rather
 * than throwing, per the route contract.
 */
function parseListQuery(raw) {
    const sortRaw = Array.isArray(raw.sort) ? raw.sort[0] : raw.sort;
    const sort = VALID_SORTS.includes(sortRaw)
        ? sortRaw
        : "relevance";
    return {
        sort,
        page: parsePositiveInt(raw.page, 1),
        pageSize: parsePositiveInt(raw.pageSize, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE),
        minPrice: parseOptionalNonNegativeNumber(raw.minPrice),
        maxPrice: parseOptionalNonNegativeNumber(raw.maxPrice),
        minRating: parseOptionalNonNegativeNumber(raw.minRating),
    };
}
/**
 * Applies price/rating filters, then sort, then pagination, to a base list
 * of products. `scores` (product id -> relevance score, higher = better),
 * when supplied, drives the `relevance` sort; otherwise `relevance` is a
 * no-op that preserves incoming order.
 */
function buildListResult(base, query, scores) {
    let items = base;
    if (query.minPrice !== undefined) {
        items = items.filter((p) => p.price >= query.minPrice);
    }
    if (query.maxPrice !== undefined) {
        items = items.filter((p) => p.price <= query.maxPrice);
    }
    if (query.minRating !== undefined) {
        items = items.filter((p) => p.rating >= query.minRating);
    }
    items = sortProducts(items, query.sort, scores);
    const total = items.length;
    const start = (query.page - 1) * query.pageSize;
    const pageItems = items.slice(start, start + query.pageSize);
    return {
        items: pageItems,
        total,
        page: query.page,
        pageSize: query.pageSize,
    };
}
/**
 * `newest` has no dedicated timestamp field on Product; product ids are
 * assigned in catalog authoring order within each category (e.g. "ele-001"
 * .. "ele-010"), so higher id sorts as more recently added. Deterministic
 * and stable across process restarts.
 */
function sortProducts(items, sort, scores) {
    const sorted = [...items];
    switch (sort) {
        case "price-asc":
            sorted.sort((a, b) => a.price - b.price);
            return sorted;
        case "price-desc":
            sorted.sort((a, b) => b.price - a.price);
            return sorted;
        case "rating":
            sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
            return sorted;
        case "newest":
            sorted.sort((a, b) => b.id.localeCompare(a.id));
            return sorted;
        case "relevance":
        default:
            if (scores) {
                sorted.sort((a, b) => {
                    const sa = scores.get(a.id) ?? 0;
                    const sb = scores.get(b.id) ?? 0;
                    return sb - sa;
                });
            }
            return sorted;
    }
}
//# sourceMappingURL=query.js.map