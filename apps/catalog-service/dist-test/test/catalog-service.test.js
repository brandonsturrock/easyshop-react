"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
// Fast, deterministic-ish latency for the whole suite, and no injected
// failures unless a specific test overrides the rate.
process.env.LAT_CATALOG_LIST_MEAN = "1";
process.env.LAT_CATALOG_LIST_STDDEV = "0";
process.env.LAT_CATALOG_LIST_MIN = "0";
process.env.LAT_CATALOG_LIST_MAX = "5";
process.env.LAT_CATALOG_DETAIL_MEAN = "1";
process.env.LAT_CATALOG_DETAIL_STDDEV = "0";
process.env.LAT_CATALOG_DETAIL_MIN = "0";
process.env.LAT_CATALOG_DETAIL_MAX = "5";
process.env.LAT_CATALOG_SEARCH_MEAN = "1";
process.env.LAT_CATALOG_SEARCH_STDDEV = "0";
process.env.LAT_CATALOG_SEARCH_MIN = "0";
process.env.LAT_CATALOG_SEARCH_MAX = "5";
process.env.CATALOG_DETAIL_ERROR_RATE = "0";
// Import after env is set — createApp() reads latency env at call time, but
// import order doesn't matter here since it never reads env at module load.
const app_js_1 = require("../src/app.js");
let server;
let baseUrl;
(0, node_test_1.before)(async () => {
    const app = (0, app_js_1.createApp)();
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
});
(0, node_test_1.after)(async () => {
    await new Promise((resolve) => server.close(() => resolve()));
});
(0, node_test_1.test)("GET /health has no artificial delay and returns the expected shape", async () => {
    // Warm up the fetch/undici connection pool and JIT once so the timed
    // request measures the route's own cost, not first-request overhead.
    await fetch(`${baseUrl}/health`);
    const start = Date.now();
    const res = await fetch(`${baseUrl}/health`);
    const elapsed = Date.now() - start;
    strict_1.default.equal(res.status, 200);
    const body = (await res.json());
    strict_1.default.equal(body.status, "ok");
    strict_1.default.equal(body.service, "catalog-service");
    strict_1.default.equal(typeof body.uptime, "number");
    strict_1.default.ok(elapsed < 20, `expected /health under 20ms, got ${elapsed}ms`);
});
(0, node_test_1.test)("GET /categories returns all 5 categories", async () => {
    const res = await fetch(`${baseUrl}/categories`);
    strict_1.default.equal(res.status, 200);
    const body = (await res.json());
    strict_1.default.equal(body.length, 5);
});
(0, node_test_1.test)("GET /categories/:slug 200 and 404", async () => {
    const ok = await fetch(`${baseUrl}/categories/electronics`);
    strict_1.default.equal(ok.status, 200);
    const okBody = (await ok.json());
    strict_1.default.equal(okBody.slug, "electronics");
    const missing = await fetch(`${baseUrl}/categories/not-a-category`);
    strict_1.default.equal(missing.status, 404);
    const errBody = (await missing.json());
    strict_1.default.equal(errBody.status, 404);
});
(0, node_test_1.test)("GET /categories/:slug/products returns a ProductListResult", async () => {
    const res = await fetch(`${baseUrl}/categories/electronics/products`);
    strict_1.default.equal(res.status, 200);
    const body = (await res.json());
    strict_1.default.equal(body.total, 10);
    strict_1.default.equal(body.page, 1);
    strict_1.default.equal(body.pageSize, 12);
    strict_1.default.equal(body.items.length, 10);
});
(0, node_test_1.test)("GET /products/:slug 200 and 404", async () => {
    const ok = await fetch(`${baseUrl}/products/wireless-headphones`);
    strict_1.default.equal(ok.status, 200);
    const okBody = (await ok.json());
    strict_1.default.equal(okBody.slug, "wireless-headphones");
    const missing = await fetch(`${baseUrl}/products/does-not-exist`);
    strict_1.default.equal(missing.status, 404);
    const errBody = (await missing.json());
    strict_1.default.equal(errBody.code, "product_not_found");
});
(0, node_test_1.test)("GET /search returns hits for 'wool'", async () => {
    const res = await fetch(`${baseUrl}/search?q=wool`);
    strict_1.default.equal(res.status, 200);
    const body = (await res.json());
    strict_1.default.ok(body.items.length > 0, "expected at least one wool match");
    strict_1.default.ok(body.total >= body.items.length);
});
(0, node_test_1.test)("GET /search relevance ranks name matches above tag/description matches", async () => {
    const res = await fetch(`${baseUrl}/search?q=wool&pageSize=48`);
    const body = (await res.json());
    const nameMatchIdx = body.items.findIndex((p) => p.name.toLowerCase().includes("wool"));
    const nonNameMatchIdx = body.items.findIndex((p) => !p.name.toLowerCase().includes("wool"));
    if (nameMatchIdx !== -1 && nonNameMatchIdx !== -1) {
        strict_1.default.ok(nameMatchIdx < nonNameMatchIdx, "name matches should rank above non-name matches");
    }
});
(0, node_test_1.test)("pagination math is correct", async () => {
    const page1 = await fetch(`${baseUrl}/categories/electronics/products?page=1&pageSize=4`);
    const body1 = (await page1.json());
    strict_1.default.equal(body1.items.length, 4);
    strict_1.default.equal(body1.total, 10);
    strict_1.default.equal(body1.page, 1);
    strict_1.default.equal(body1.pageSize, 4);
    const page3 = await fetch(`${baseUrl}/categories/electronics/products?page=3&pageSize=4`);
    const body3 = (await page3.json());
    strict_1.default.equal(body3.items.length, 2); // 10 total, pages of 4 -> last page has 2
    strict_1.default.equal(body3.page, 3);
    // pageSize above the max (48) clamps down, invalid page falls back to 1
    const clamped = await fetch(`${baseUrl}/categories/electronics/products?pageSize=999&page=0`);
    const bodyClamped = (await clamped.json());
    strict_1.default.equal(bodyClamped.pageSize, 48);
    strict_1.default.equal(bodyClamped.page, 1);
});
(0, node_test_1.test)("sort=price-asc and price-desc order correctly", async () => {
    const asc = await fetch(`${baseUrl}/categories/electronics/products?sort=price-asc&pageSize=48`);
    const ascBody = (await asc.json());
    for (let i = 1; i < ascBody.items.length; i++) {
        strict_1.default.ok(ascBody.items[i - 1].price <= ascBody.items[i].price);
    }
    const desc = await fetch(`${baseUrl}/categories/electronics/products?sort=price-desc&pageSize=48`);
    const descBody = (await desc.json());
    for (let i = 1; i < descBody.items.length; i++) {
        strict_1.default.ok(descBody.items[i - 1].price >= descBody.items[i].price);
    }
});
(0, node_test_1.test)("sort=rating orders by rating descending", async () => {
    const res = await fetch(`${baseUrl}/categories/electronics/products?sort=rating&pageSize=48`);
    const body = (await res.json());
    for (let i = 1; i < body.items.length; i++) {
        strict_1.default.ok(body.items[i - 1].rating >= body.items[i].rating);
    }
});
(0, node_test_1.test)("sort=newest orders deterministically (id descending)", async () => {
    const res = await fetch(`${baseUrl}/categories/electronics/products?sort=newest&pageSize=48`);
    const body = (await res.json());
    for (let i = 1; i < body.items.length; i++) {
        strict_1.default.ok(body.items[i - 1].id.localeCompare(body.items[i].id) >= 0);
    }
});
(0, node_test_1.test)("sort=relevance on a plain category list preserves catalog order", async () => {
    const res = await fetch(`${baseUrl}/categories/electronics/products?sort=relevance&pageSize=48`);
    const body = (await res.json());
    const ids = body.items.map((p) => p.id);
    const sortedIds = [...ids].sort();
    strict_1.default.deepEqual(ids, sortedIds, "catalog-data ids are already in ascending authoring order");
});
(0, node_test_1.test)("invalid sort value falls back to relevance instead of erroring", async () => {
    const res = await fetch(`${baseUrl}/categories/electronics/products?sort=bogus`);
    strict_1.default.equal(res.status, 200);
});
(0, node_test_1.test)("POST /products/batch returns matching products for given ids", async () => {
    const res = await fetch(`${baseUrl}/products/batch`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids: ["ele-001", "bok-001", "does-not-exist"] }),
    });
    strict_1.default.equal(res.status, 200);
    const body = (await res.json());
    strict_1.default.equal(body.length, 2);
    const ids = body.map((p) => p.id).sort();
    strict_1.default.deepEqual(ids, ["bok-001", "ele-001"]);
});
(0, node_test_1.test)("GET /related/:slug returns up to `limit` related products", async () => {
    const res = await fetch(`${baseUrl}/related/wireless-headphones?limit=2`);
    strict_1.default.equal(res.status, 200);
    const body = (await res.json());
    strict_1.default.ok(body.length <= 2);
    for (const p of body) {
        strict_1.default.notEqual(p.slug, "wireless-headphones");
    }
});
(0, node_test_1.test)("GET /merchandising returns featured/newArrivals/bestSellers shape", async () => {
    const res = await fetch(`${baseUrl}/merchandising`);
    strict_1.default.equal(res.status, 200);
    const body = (await res.json());
    strict_1.default.equal(body.featured.length, 8);
    strict_1.default.equal(body.newArrivals.length, 8);
    strict_1.default.equal(body.bestSellers.length, 8);
});
(0, node_test_1.test)("CATALOG_DETAIL_ERROR_RATE=1 forces a 503 on product detail", async () => {
    process.env.CATALOG_DETAIL_ERROR_RATE = "1";
    const errApp = (0, app_js_1.createApp)();
    const errServer = errApp.listen(0);
    await new Promise((resolve) => errServer.once("listening", resolve));
    const { port } = errServer.address();
    try {
        const res = await fetch(`http://127.0.0.1:${port}/products/wireless-headphones`);
        strict_1.default.equal(res.status, 503);
        const body = (await res.json());
        strict_1.default.equal(body.code, "catalog_unavailable");
        strict_1.default.equal(body.status, 503);
    }
    finally {
        process.env.CATALOG_DETAIL_ERROR_RATE = "0";
        await new Promise((resolve) => errServer.close(() => resolve()));
    }
});
//# sourceMappingURL=catalog-service.test.js.map