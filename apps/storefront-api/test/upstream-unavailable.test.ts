import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../src/app.js";
import { startApp, testConfig } from "./helpers.js";

test("connection refused downstream becomes 502 upstream_unavailable", async () => {
  const config = await testConfig();
  const app = createApp(config);
  const server = await startApp(app);

  try {
    const res = await fetch(`${server.url}/api/categories`);
    assert.equal(res.status, 502);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.code, "upstream_unavailable");
    assert.equal(body.status, 502);
    assert.equal(typeof body.message, "string");
    assert.equal(body.stack, undefined, "must not leak a stack trace");
  } finally {
    await server.close();
  }
});

test("unmatched /api/* route returns a 404 ApiError", async () => {
  const config = await testConfig();
  const app = createApp(config);
  const server = await startApp(app);

  try {
    const res = await fetch(`${server.url}/api/nope`);
    assert.equal(res.status, 404);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.code, "not_found");
    assert.equal(body.status, 404);
  } finally {
    await server.close();
  }
});
