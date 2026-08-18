"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const index_js_1 = require("../src/index.js");
(0, node_test_1.test)("validateCatalog passes on the shipped data", () => {
    strict_1.default.doesNotThrow(() => (0, index_js_1.validateCatalog)());
});
(0, node_test_1.test)("catalog has 50 products, 10 per category, 5 categories", () => {
    strict_1.default.equal(index_js_1.products.length, 50);
    strict_1.default.equal(index_js_1.categories.length, 5);
    for (const c of index_js_1.categories) {
        strict_1.default.equal(index_js_1.products.filter((p) => p.categoryId === c.id).length, 10, `category ${c.id} should have 10 products`);
    }
});
(0, node_test_1.test)("exactly 3 products are out of stock, across different categories", () => {
    const outOfStock = index_js_1.products.filter((p) => !p.inStock);
    strict_1.default.equal(outOfStock.length, 3);
    const categorySet = new Set(outOfStock.map((p) => p.categoryId));
    strict_1.default.ok(categorySet.size >= 2, "out-of-stock products should span multiple categories");
});
(0, node_test_1.test)("getProductBySlug / getProductById resolve", () => {
    const bySlug = (0, index_js_1.getProductBySlug)("wireless-headphones");
    strict_1.default.ok(bySlug);
    strict_1.default.equal(bySlug?.id, "ele-001");
    const byId = (0, index_js_1.getProductById)("bok-001");
    strict_1.default.ok(byId);
    strict_1.default.equal(byId?.slug, "the-shattered-crown");
    strict_1.default.equal((0, index_js_1.getProductBySlug)("does-not-exist"), undefined);
});
(0, node_test_1.test)("getProductsByCategory returns 10 items for each category", () => {
    for (const c of index_js_1.categories) {
        strict_1.default.equal((0, index_js_1.getProductsByCategory)(c.slug).length, 10);
    }
});
(0, node_test_1.test)("getCategoryBySlug resolves", () => {
    strict_1.default.equal((0, index_js_1.getCategoryBySlug)("electronics")?.name, "Electronics");
    strict_1.default.equal((0, index_js_1.getCategoryBySlug)("nope"), undefined);
});
(0, node_test_1.test)("merchandising lists are 8 items and mostly non-overlapping", () => {
    const featured = (0, index_js_1.getFeatured)();
    const newArrivals = (0, index_js_1.getNewArrivals)();
    const bestSellers = (0, index_js_1.getBestSellers)();
    strict_1.default.equal(featured.length, 8);
    strict_1.default.equal(newArrivals.length, 8);
    strict_1.default.equal(bestSellers.length, 8);
    const featuredSlugs = new Set(featured.map((p) => p.slug));
    const newSlugs = new Set(newArrivals.map((p) => p.slug));
    const bestSlugs = new Set(bestSellers.map((p) => p.slug));
    const overlapFeaturedNew = [...featuredSlugs].filter((s) => newSlugs.has(s));
    const overlapFeaturedBest = [...featuredSlugs].filter((s) => bestSlugs.has(s));
    const overlapNewBest = [...newSlugs].filter((s) => bestSlugs.has(s));
    strict_1.default.equal(overlapFeaturedNew.length, 0);
    strict_1.default.equal(overlapFeaturedBest.length, 0);
    strict_1.default.equal(overlapNewBest.length, 0);
});
(0, node_test_1.test)("getBestSellers is sorted by reviewCount descending", () => {
    const bestSellers = (0, index_js_1.getBestSellers)();
    for (let i = 1; i < bestSellers.length; i++) {
        strict_1.default.ok(bestSellers[i - 1].reviewCount >= bestSellers[i].reviewCount);
    }
});
(0, node_test_1.test)("getRelated returns same-category products, excluding itself", () => {
    const related = (0, index_js_1.getRelated)("wool-blend-sweater", 4);
    strict_1.default.ok(related.length > 0);
    strict_1.default.ok(related.length <= 4);
    for (const p of related) {
        strict_1.default.equal(p.categoryId, "apparel");
        strict_1.default.notEqual(p.slug, "wool-blend-sweater");
    }
});
(0, node_test_1.test)("search for 'wool' matches multiple products (name/tags/shortDescription scan)", () => {
    const q = "wool";
    const matches = index_js_1.products.filter((p) => p.name.toLowerCase().includes(q) ||
        p.tags.some((t) => t.includes(q)) ||
        p.shortDescription.toLowerCase().includes(q));
    strict_1.default.ok(matches.length >= 2, `expected multiple wool matches, got ${matches.length}`);
});
(0, node_test_1.test)("every product image path matches its slug", () => {
    for (const p of index_js_1.products) {
        strict_1.default.equal(p.image, `/images/products/${p.slug}.png`);
    }
});
//# sourceMappingURL=catalog.test.js.map