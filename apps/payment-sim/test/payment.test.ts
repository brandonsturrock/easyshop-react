import { test, before } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/index.js";

before(() => {
  // Keep the latency middleware effectively instant and disable the
  // independent slow-tail so outcome tests are fast and deterministic.
  process.env.LAT_PAYMENT_AUTHORIZE_MEAN = "1";
  process.env.LAT_PAYMENT_AUTHORIZE_STDDEV = "0";
  process.env.LAT_PAYMENT_AUTHORIZE_MIN = "0";
  process.env.LAT_PAYMENT_AUTHORIZE_MAX = "1";
  process.env.PAYMENT_SLOW_RATE = "0";
});

function startServer() {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

const VALID_BODY = { amount: 12900, currency: "USD", cardLast4: "4242", cardBrand: "visa" };

test("GET /health returns ok with no artificial delay", async () => {
  const { server, baseUrl } = startServer();
  try {
    const res = await fetch(`${baseUrl}/health`);
    const body = (await res.json()) as any;
    assert.equal(res.status, 200);
    assert.equal(body.status, "ok");
    assert.equal(body.service, "payment-sim");
  } finally {
    server.close();
  }
});

test("PAYMENT_ERROR_RATE=1 -> every authorize call returns a real 500", async () => {
  process.env.PAYMENT_ERROR_RATE = "1";
  process.env.PAYMENT_DECLINE_RATE = "0";
  const { server, baseUrl } = startServer();
  try {
    for (let i = 0; i < 5; i++) {
      const res = await fetch(`${baseUrl}/authorize`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(VALID_BODY),
      });
      const body = (await res.json()) as any;
      assert.equal(res.status, 500);
      assert.equal(body.code, "processor_error");
    }
  } finally {
    server.close();
    process.env.PAYMENT_ERROR_RATE = "0.01";
  }
});

test("PAYMENT_DECLINE_RATE=1 (error rate 0) -> every authorize call returns a real 402", async () => {
  process.env.PAYMENT_ERROR_RATE = "0";
  process.env.PAYMENT_DECLINE_RATE = "1";
  const { server, baseUrl } = startServer();
  try {
    for (let i = 0; i < 5; i++) {
      const res = await fetch(`${baseUrl}/authorize`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(VALID_BODY),
      });
      const body = (await res.json()) as any;
      assert.equal(res.status, 402);
      assert.equal(body.code, "card_declined");
      assert.match(body.message, /declined/i);
    }
  } finally {
    server.close();
    process.env.PAYMENT_DECLINE_RATE = "0.03";
  }
});

test("both rates 0 -> 200 with authorized:true and a tx_ transaction id", async () => {
  process.env.PAYMENT_ERROR_RATE = "0";
  process.env.PAYMENT_DECLINE_RATE = "0";
  const { server, baseUrl } = startServer();
  try {
    const res = await fetch(`${baseUrl}/authorize`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(VALID_BODY),
    });
    const body = (await res.json()) as any;
    assert.equal(res.status, 200);
    assert.equal(body.authorized, true);
    assert.match(body.transactionId, /^tx_[0-9a-f]{24}$/);
    assert.equal(body.amount, VALID_BODY.amount);
    assert.equal(typeof body.authorizedAt, "string");
  } finally {
    server.close();
    process.env.PAYMENT_ERROR_RATE = "0.01";
    process.env.PAYMENT_DECLINE_RATE = "0.03";
  }
});

test("invalid body -> 422", async () => {
  process.env.PAYMENT_ERROR_RATE = "0";
  process.env.PAYMENT_DECLINE_RATE = "0";
  const { server, baseUrl } = startServer();
  try {
    const res = await fetch(`${baseUrl}/authorize`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ amount: "not-a-number" }),
    });
    assert.equal(res.status, 422);
  } finally {
    server.close();
  }
});
