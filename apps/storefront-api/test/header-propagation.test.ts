import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../src/app.js";
import { sendJson, startApp, startStub, testConfig } from "./helpers.js";

/**
 * The most important test in the package: proves that x-easyshop-session,
 * traceparent, and any x-dynatrace* header on the inbound request reach the
 * downstream service unchanged. This is what lets Dynatrace stitch the
 * distributed trace across the BFF hop.
 */
test("propagates x-easyshop-session, traceparent, and x-dynatrace headers to the downstream call", async () => {
  const catalog = await startStub((_req, res) => {
    sendJson(res, 200, []);
  });

  const config = await testConfig({ catalogServiceUrl: catalog.url });
  const app = createApp(config);
  const server = await startApp(app);

  const sessionId = "session-abc-123";
  const traceparent = "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01";
  const tracestate = "dt=abc123";
  const dynatraceValue = "MT_3_1_2_3_4";

  try {
    const res = await fetch(`${server.url}/api/categories`, {
      headers: {
        "x-easyshop-session": sessionId,
        traceparent,
        tracestate,
        "x-dynatrace": dynatraceValue,
      },
    });
    assert.equal(res.status, 200);

    assert.equal(catalog.requests.length, 1);
    const downstreamHeaders = catalog.requests[0].headers;

    assert.equal(downstreamHeaders["x-easyshop-session"], sessionId);
    assert.equal(downstreamHeaders["traceparent"], traceparent);
    assert.equal(downstreamHeaders["tracestate"], tracestate);
    assert.equal(downstreamHeaders["x-dynatrace"], dynatraceValue);
  } finally {
    await server.close();
    await catalog.close();
  }
});

test("propagates headers on POST calls with a body too", async () => {
  const cart = await startStub((_req, res) => {
    sendJson(res, 200, { id: "cart-1", lines: [], subtotal: 0, discount: 0, shipping: 0, tax: 0, total: 0 });
  });

  const config = await testConfig({ cartServiceUrl: cart.url });
  const app = createApp(config);
  const server = await startApp(app);

  const sessionId = "session-xyz-789";
  const traceparent = "00-1111111111111111111111111111111a-2222222222222222-01";

  try {
    const res = await fetch(`${server.url}/api/cart/items`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-easyshop-session": sessionId,
        traceparent,
        "x-dynatrace-test": "value-1",
      },
      body: JSON.stringify({ productId: "ele-001", quantity: 1 }),
    });
    assert.equal(res.status, 200);

    assert.equal(cart.requests.length, 1);
    const downstreamHeaders = cart.requests[0].headers;
    assert.equal(downstreamHeaders["x-easyshop-session"], sessionId);
    assert.equal(downstreamHeaders["traceparent"], traceparent);
    assert.equal(downstreamHeaders["x-dynatrace-test"], "value-1");
    assert.deepEqual(cart.requests[0].body, { productId: "ele-001", quantity: 1 });
  } finally {
    await server.close();
    await cart.close();
  }
});
