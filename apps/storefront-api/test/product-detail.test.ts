import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../src/app.js";
import { sendJson, startApp, startStub, testConfig } from "./helpers.js";

test("GET /api/products/:slug issues detail and related calls and merges them", async () => {
  const catalog = await startStub((req, res) => {
    if (req.path === "/products/wireless-headphones") {
      sendJson(res, 200, { id: "ele-001", slug: "wireless-headphones", name: "Wireless Headphones" });
      return;
    }
    if (req.path === "/related/wireless-headphones?limit=4") {
      sendJson(res, 200, [{ id: "ele-002", slug: "bluetooth-speaker", name: "Bluetooth Speaker" }]);
      return;
    }
    sendJson(res, 404, { code: "not_found", message: "no route", status: 404 });
  });

  const config = await testConfig({ catalogServiceUrl: catalog.url });
  const app = createApp(config);
  const server = await startApp(app);

  try {
    const res = await fetch(`${server.url}/api/products/wireless-headphones`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { product: { slug: string }; related: { slug: string }[] };
    assert.equal(body.product.slug, "wireless-headphones");
    assert.equal(body.related.length, 1);
    assert.equal(body.related[0].slug, "bluetooth-speaker");

    const paths = catalog.requests.map((r) => r.path).sort();
    assert.deepEqual(paths, [
      "/products/wireless-headphones",
      "/related/wireless-headphones?limit=4",
    ]);
  } finally {
    await server.close();
    await catalog.close();
  }
});
