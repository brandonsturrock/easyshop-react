"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchProducts = searchProducts;
/**
 * Case-insensitive scan over name + tags + shortDescription (BUILD-PLAN §7).
 * Returns matching products plus a relevance score (name match > tag match >
 * description match; a product can accumulate more than one).
 */
function searchProducts(products, rawQuery) {
    const q = rawQuery.trim().toLowerCase();
    const scores = new Map();
    if (q.length === 0) {
        return { items: [], scores };
    }
    const items = [];
    for (const p of products) {
        let score = 0;
        if (p.name.toLowerCase().includes(q))
            score += 4;
        if (p.tags.some((tag) => tag.toLowerCase().includes(q)))
            score += 2;
        if (p.shortDescription.toLowerCase().includes(q))
            score += 1;
        if (score > 0) {
            scores.set(p.id, score);
            items.push(p);
        }
    }
    return { items, scores };
}
//# sourceMappingURL=search.js.map