import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../src/app.js";
import { delay, sendJson, startApp, startStub, testConfig } from "./helpers.js";

test("GET /api/home issues its two catalog calls concurrently", async () => {
  const timings: Record<string, { start: number; end: number }> = {};

  const catalog = await startStub(async (req, res) => {
    if (req.path === "/merchandising") {
      const start = Date.now();
      await delay(80);
      timings.merchandising = { start, end: Date.now() };
      sendJson(res, 200, { featured: [], newArrivals: [], bestSellers: [] });
      return;
    }
    if (req.path === "/categories") {
      const start = Date.now();
      await delay(80);
      timings.categories = { start, end: Date.now() };
      sendJson(res, 200, []);
      return;
    }
    sendJson(res, 404, { code: "not_found", message: "no route", status: 404 });
  });

  const config = await testConfig({ catalogServiceUrl: catalog.url });
  const app = createApp(config);
  const server = await startApp(app);

  try {
    const res = await fetch(`${server.url}/api/home`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, {
      featured: [],
      newArrivals: [],
      bestSellers: [],
      categories: [],
    });

    // Both calls were made.
    assert.ok(timings.merchandising, "merchandising call was not made");
    assert.ok(timings.categories, "categories call was not made");

    // Overlap proves concurrency: each call's start is before the other's end.
    assert.ok(
      timings.merchandising.start < timings.categories.end,
      "merchandising did not overlap with categories",
    );
    assert.ok(
      timings.categories.start < timings.merchandising.end,
      "categories did not overlap with merchandising",
    );
  } finally {
    await server.close();
    await catalog.close();
  }
});
