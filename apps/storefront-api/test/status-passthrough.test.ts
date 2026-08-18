import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../src/app.js";
import { sendJson, startApp, startStub, testConfig } from "./helpers.js";

const CASES = [
  { status: 402, code: "card_declined" },
  { status: 401, code: "unauthorized" },
  { status: 404, code: "not_found" },
  { status: 503, code: "service_unavailable" },
];

for (const { status, code } of CASES) {
  test(`downstream ${status} passes through unchanged as ${status}`, async () => {
    const catalog = await startStub((_req, res) => {
      sendJson(res, status, { code, message: `downstream said ${status}`, status });
    });

    const config = await testConfig({ catalogServiceUrl: catalog.url });
    const app = createApp(config);
    const server = await startApp(app);

    try {
      const res = await fetch(`${server.url}/api/categories/electronics`);
      assert.equal(res.status, status, `expected BFF to return ${status}, got ${res.status}`);
      const body = (await res.json()) as Record<string, unknown>;
      assert.equal(body.status, status);
      assert.equal(body.code, code);
      assert.equal(typeof body.message, "string");
      assert.equal(body.stack, undefined, "must not leak a stack trace");
    } finally {
      await server.close();
      await catalog.close();
    }
  });
}
