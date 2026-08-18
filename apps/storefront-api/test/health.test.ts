import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../src/app.js";
import { startApp, testConfig } from "./helpers.js";

test("GET /health responds instantly with no artificial delay, even with all downstreams dead", async () => {
  // testConfig() defaults every downstream URL to a dead port.
  const config = await testConfig();
  const app = createApp(config);
  const server = await startApp(app);

  try {
    // Warm up the connection once so TCP/JIT startup cost isn't mistaken
    // for route latency, then take the best of several timed samples.
    await fetch(`${server.url}/health`);

    let best = Infinity;
    let lastBody: { status: string; service: string; uptime: number } | undefined;
    for (let i = 0; i < 5; i++) {
      const started = Date.now();
      const res = await fetch(`${server.url}/health`);
      const elapsed = Date.now() - started;
      best = Math.min(best, elapsed);
      assert.equal(res.status, 200);
      lastBody = (await res.json()) as { status: string; service: string; uptime: number };
    }

    assert.ok(lastBody);
    assert.equal(lastBody.status, "ok");
    assert.equal(lastBody.service, "storefront-api");
    assert.equal(typeof lastBody.uptime, "number");
    assert.ok(best < 20, `expected /health under 20ms, best of 5 was ${best}ms`);
  } finally {
    await server.close();
  }
});
