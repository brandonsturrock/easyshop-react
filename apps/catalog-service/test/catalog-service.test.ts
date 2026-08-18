import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import type { Product, ProductListResult, Category, ApiError } from "@easyshop/shared";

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
import { createApp } from "../src/app.js";

let server: Server;
let baseUrl: string;

before(async () => {
  const app = createApp();
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("GET /health has no artificial delay and returns the expected shape", async () => {
  // Warm up the fetch/undici connection pool and JIT once so the timed
  // request measures the route's own cost, not first-request overhead.
  await fetch(`${baseUrl}/health`);

  const start = Date.now();
  const res = await fetch(`${baseUrl}/health`);
  const elapsed = Date.now() - start;
  assert.equal(res.status, 200);
  const body = (await res.json()) as { status: string; service: string; uptime: number };
  assert.equal(body.status, "ok");
  assert.equal(body.service, "catalog-service");
  assert.equal(typeof body.uptime, "number");
  assert.ok(elapsed < 20, `expected /health under 20ms, got ${elapsed}ms`);
});

test("GET /categories returns all 5 categories", async () => {
  const res = await fetch(`${baseUrl}/categories`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as Category[];
  assert.equal(body.length, 5);
});

test("GET /categories/:slug 200 and 404", async () => {
  const ok = await fetch(`${baseUrl}/categories/electronics`);
  assert.equal(ok.status, 200);
  const okBody = (await ok.json()) as Category;
  assert.equal(okBody.slug, "electronics");

  const missing = await fetch(`${baseUrl}/categories/not-a-category`);
  assert.equal(missing.status, 404);
  const errBody = (await missing.json()) as ApiError;
  assert.equal(errBody.status, 404);
});

test("GET /categories/:slug/products returns a ProductListResult", async () => {
  const res = await fetch(`${baseUrl}/categories/electronics/products`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as ProductListResult;
  assert.equal(body.total, 10);
  assert.equal(body.page, 1);
  assert.equal(body.pageSize, 12);
  assert.equal(body.items.length, 10);
});

test("GET /products/:slug 200 and 404", async () => {
  const ok = await fetch(`${baseUrl}/products/wireless-headphones`);
  assert.equal(ok.status, 200);
  const okBody = (await ok.json()) as Product;
  assert.equal(okBody.slug, "wireless-headphones");

  const missing = await fetch(`${baseUrl}/products/does-not-exist`);
  assert.equal(missing.status, 404);
  const errBody = (await missing.json()) as ApiError;
  assert.equal(errBody.code, "product_not_found");
});

test("GET /search returns hits for 'wool'", async () => {
  const res = await fetch(`${baseUrl}/search?q=wool`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as ProductListResult;
  assert.ok(body.items.length > 0, "expected at least one wool match");
  assert.ok(body.total >= body.items.length);
});

test("GET /search relevance ranks name matches above tag/description matches", async () => {
  const res = await fetch(`${baseUrl}/search?q=wool&pageSize=48`);
  const body = (await res.json()) as ProductListResult;
  const nameMatchIdx = body.items.findIndex((p) => p.name.toLowerCase().includes("wool"));
  const nonNameMatchIdx = body.items.findIndex((p) => !p.name.toLowerCase().includes("wool"));
  if (nameMatchIdx !== -1 && nonNameMatchIdx !== -1) {
    assert.ok(nameMatchIdx < nonNameMatchIdx, "name matches should rank above non-name matches");
  }
});

test("pagination math is correct", async () => {
  const page1 = await fetch(`${baseUrl}/categories/electronics/products?page=1&pageSize=4`);
  const body1 = (await page1.json()) as ProductListResult;
  assert.equal(body1.items.length, 4);
  assert.equal(body1.total, 10);
  assert.equal(body1.page, 1);
  assert.equal(body1.pageSize, 4);

  const page3 = await fetch(`${baseUrl}/categories/electronics/products?page=3&pageSize=4`);
  const body3 = (await page3.json()) as ProductListResult;
  assert.equal(body3.items.length, 2); // 10 total, pages of 4 -> last page has 2
  assert.equal(body3.page, 3);

  // pageSize above the max (48) clamps down, invalid page falls back to 1
  const clamped = await fetch(`${baseUrl}/categories/electronics/products?pageSize=999&page=0`);
  const bodyClamped = (await clamped.json()) as ProductListResult;
  assert.equal(bodyClamped.pageSize, 48);
  assert.equal(bodyClamped.page, 1);
});

test("sort=price-asc and price-desc order correctly", async () => {
  const asc = await fetch(`${baseUrl}/categories/electronics/products?sort=price-asc&pageSize=48`);
  const ascBody = (await asc.json()) as ProductListResult;
  for (let i = 1; i < ascBody.items.length; i++) {
    assert.ok(ascBody.items[i - 1].price <= ascBody.items[i].price);
  }

  const desc = await fetch(`${baseUrl}/categories/electronics/products?sort=price-desc&pageSize=48`);
  const descBody = (await desc.json()) as ProductListResult;
  for (let i = 1; i < descBody.items.length; i++) {
    assert.ok(descBody.items[i - 1].price >= descBody.items[i].price);
  }
});

test("sort=rating orders by rating descending", async () => {
  const res = await fetch(`${baseUrl}/categories/electronics/products?sort=rating&pageSize=48`);
  const body = (await res.json()) as ProductListResult;
  for (let i = 1; i < body.items.length; i++) {
    assert.ok(body.items[i - 1].rating >= body.items[i].rating);
  }
});

test("sort=newest orders deterministically (id descending)", async () => {
  const res = await fetch(`${baseUrl}/categories/electronics/products?sort=newest&pageSize=48`);
  const body = (await res.json()) as ProductListResult;
  for (let i = 1; i < body.items.length; i++) {
    assert.ok(body.items[i - 1].id.localeCompare(body.items[i].id) >= 0);
  }
});

test("sort=relevance on a plain category list preserves catalog order", async () => {
  const res = await fetch(`${baseUrl}/categories/electronics/products?sort=relevance&pageSize=48`);
  const body = (await res.json()) as ProductListResult;
  const ids = body.items.map((p) => p.id);
  const sortedIds = [...ids].sort();
  assert.deepEqual(ids, sortedIds, "catalog-data ids are already in ascending authoring order");
});

test("invalid sort value falls back to relevance instead of erroring", async () => {
  const res = await fetch(`${baseUrl}/categories/electronics/products?sort=bogus`);
  assert.equal(res.status, 200);
});

test("POST /products/batch returns matching products for given ids", async () => {
  const res = await fetch(`${baseUrl}/products/batch`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ids: ["ele-001", "bok-001", "does-not-exist"] }),
  });
  assert.equal(res.status, 200);
  const body = (await res.json()) as Product[];
  assert.equal(body.length, 2);
  const ids = body.map((p) => p.id).sort();
  assert.deepEqual(ids, ["bok-001", "ele-001"]);
});

test("GET /related/:slug returns up to `limit` related products", async () => {
  const res = await fetch(`${baseUrl}/related/wireless-headphones?limit=2`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as Product[];
  assert.ok(body.length <= 2);
  for (const p of body) {
    assert.notEqual(p.slug, "wireless-headphones");
  }
});

test("GET /merchandising returns featured/newArrivals/bestSellers shape", async () => {
  const res = await fetch(`${baseUrl}/merchandising`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as { featured: Product[]; newArrivals: Product[]; bestSellers: Product[] };
  assert.equal(body.featured.length, 8);
  assert.equal(body.newArrivals.length, 8);
  assert.equal(body.bestSellers.length, 8);
});

test("CATALOG_DETAIL_ERROR_RATE=1 forces a 503 on product detail", async () => {
  process.env.CATALOG_DETAIL_ERROR_RATE = "1";
  const errApp = createApp();
  const errServer = errApp.listen(0);
  await new Promise<void>((resolve) => errServer.once("listening", resolve));
  const { port } = errServer.address() as AddressInfo;

  try {
    const res = await fetch(`http://127.0.0.1:${port}/products/wireless-headphones`);
    assert.equal(res.status, 503);
    const body = (await res.json()) as ApiError;
    assert.equal(body.code, "catalog_unavailable");
    assert.equal(body.status, 503);
  } finally {
    process.env.CATALOG_DETAIL_ERROR_RATE = "0";
    await new Promise<void>((resolve) => errServer.close(() => resolve()));
  }
});
