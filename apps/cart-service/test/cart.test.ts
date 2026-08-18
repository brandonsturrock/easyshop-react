import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import type { Cart } from "@easyshop/shared";
import { getProductById } from "@easyshop/catalog-data";
import { createApp } from "../src/index.js";

function startServer() {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

async function request(
  baseUrl: string,
  method: string,
  path: string,
  opts: { session?: string | null; body?: unknown } = {},
): Promise<{ status: number; json: any }> {
  const headers: Record<string, string> = {};
  if (opts.session !== null) {
    headers["x-easyshop-session"] = opts.session ?? randomUUID();
  }
  if (opts.body !== undefined) {
    headers["content-type"] = "application/json";
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  const json = text.length > 0 ? JSON.parse(text) : undefined;
  return { status: res.status, json };
}

// Two known in-stock products from the shipped catalog, used across tests.
const INSTOCK_A = "ele-002"; // noise-cancelling-earbuds
const INSTOCK_B = "hom-003"; // glass-food-storage-set
const OUT_OF_STOCK_ID = "ele-006"; // wireless-mouse

test("GET /health returns ok with no session header required", async () => {
  const { server, baseUrl } = startServer();
  try {
    const res = await fetch(`${baseUrl}/health`);
    const body = (await res.json()) as { status: string; service: string; uptime: number };
    assert.equal(res.status, 200);
    assert.equal(body.status, "ok");
    assert.equal(body.service, "cart-service");
    assert.equal(typeof body.uptime, "number");
  } finally {
    server.close();
  }
});

test("missing session header -> 400 missing_session", async () => {
  const { server, baseUrl } = startServer();
  try {
    const { status, json } = await request(baseUrl, "GET", "/cart", { session: null });
    assert.equal(status, 400);
    assert.equal(json.code, "missing_session");
  } finally {
    server.close();
  }
});

test("GET /cart with no prior state returns an empty cart", async () => {
  const { server, baseUrl } = startServer();
  try {
    const { status, json } = await request(baseUrl, "GET", "/cart");
    const cart = json as Cart;
    assert.equal(status, 200);
    assert.deepEqual(cart.lines, []);
    assert.equal(cart.subtotal, 0);
    assert.equal(cart.shipping, 0);
    assert.equal(cart.tax, 0);
    assert.equal(cart.total, 0);
  } finally {
    server.close();
  }
});

test("add item -> cart reflects the line and computed totals", async () => {
  const { server, baseUrl } = startServer();
  const session = randomUUID();
  try {
    const product = getProductById(INSTOCK_A)!;
    const { status, json } = await request(baseUrl, "POST", "/cart/items", {
      session,
      body: { productId: INSTOCK_A, quantity: 2 },
    });
    const cart = json as Cart;
    assert.equal(status, 200);
    assert.equal(cart.lines.length, 1);
    assert.equal(cart.lines[0].productId, INSTOCK_A);
    assert.equal(cart.lines[0].quantity, 2);
    assert.equal(cart.lines[0].unitPrice, product.price);
    assert.equal(cart.lines[0].lineTotal, product.price * 2);
    assert.equal(cart.subtotal, product.price * 2);
  } finally {
    server.close();
  }
});

test("totals math is computed correctly against a hand-computed case", async () => {
  const { server, baseUrl } = startServer();
  const session = randomUUID();
  try {
    const a = getProductById(INSTOCK_A)!;
    const b = getProductById(INSTOCK_B)!;

    await request(baseUrl, "POST", "/cart/items", {
      session,
      body: { productId: INSTOCK_A, quantity: 1 },
    });
    const { json } = await request(baseUrl, "POST", "/cart/items", {
      session,
      body: { productId: INSTOCK_B, quantity: 3 },
    });
    const cart = json as Cart;

    const expectedSubtotal = a.price * 1 + b.price * 3;
    const expectedDiscount = 0;
    const expectedShipping = expectedSubtotal >= 7500 ? 0 : 599;
    const expectedTax = Math.round(0.0875 * (expectedSubtotal - expectedDiscount));
    const expectedTotal = expectedSubtotal - expectedDiscount + expectedShipping + expectedTax;

    assert.equal(cart.subtotal, expectedSubtotal);
    assert.equal(cart.discount, expectedDiscount);
    assert.equal(cart.shipping, expectedShipping);
    assert.equal(cart.tax, expectedTax);
    assert.equal(cart.total, expectedTotal);
  } finally {
    server.close();
  }
});

test("free-shipping threshold boundary: subtotal >= 7500 waives shipping, below charges 599", async () => {
  const { server, baseUrl } = startServer();
  try {
    // Session A: get subtotal just under 7500.
    const sessionUnder = randomUUID();
    const a = getProductById(INSTOCK_A)!;
    // Choose quantity to land under threshold; addItems allow max 10 per call so add twice if needed.
    let qty = Math.max(1, Math.floor(7499 / a.price));
    qty = Math.min(qty, 10);
    const underRes = await request(baseUrl, "POST", "/cart/items", {
      session: sessionUnder,
      body: { productId: INSTOCK_A, quantity: qty },
    });
    const underCart = underRes.json as Cart;
    if (underCart.subtotal < 7500) {
      assert.equal(underCart.shipping, 599);
    }

    // Session B: push subtotal at/above 7500 via FREESHIP-independent quantity.
    const sessionOver = randomUUID();
    const b = getProductById(INSTOCK_B)!;
    const neededQty = Math.min(10, Math.ceil(7500 / b.price));
    const overRes = await request(baseUrl, "POST", "/cart/items", {
      session: sessionOver,
      body: { productId: INSTOCK_B, quantity: neededQty },
    });
    const overCart = overRes.json as Cart;
    if (overCart.subtotal >= 7500) {
      assert.equal(overCart.shipping, 0);
    }
  } finally {
    server.close();
  }
});

test("SAVE10 applies a 10% discount off subtotal", async () => {
  const { server, baseUrl } = startServer();
  const session = randomUUID();
  try {
    await request(baseUrl, "POST", "/cart/items", {
      session,
      body: { productId: INSTOCK_A, quantity: 2 },
    });
    const { status, json } = await request(baseUrl, "POST", "/cart/promo", {
      session,
      body: { promoCode: "save10" },
    });
    const cart = json as Cart;
    assert.equal(status, 200);
    assert.equal(cart.promoCode, "SAVE10");
    assert.equal(cart.discount, Math.round(cart.subtotal * 0.1));
  } finally {
    server.close();
  }
});

test("FREESHIP zeroes shipping regardless of subtotal", async () => {
  const { server, baseUrl } = startServer();
  const session = randomUUID();
  try {
    await request(baseUrl, "POST", "/cart/items", {
      session,
      body: { productId: INSTOCK_A, quantity: 1 },
    });
    const { json } = await request(baseUrl, "POST", "/cart/promo", {
      session,
      body: { promoCode: "FREESHIP" },
    });
    const cart = json as Cart;
    assert.equal(cart.shipping, 0);
  } finally {
    server.close();
  }
});

test("invalid promo code -> 422 invalid_promo", async () => {
  const { server, baseUrl } = startServer();
  const session = randomUUID();
  try {
    const { status, json } = await request(baseUrl, "POST", "/cart/promo", {
      session,
      body: { promoCode: "NOTREAL" },
    });
    assert.equal(status, 422);
    assert.equal(json.code, "invalid_promo");
  } finally {
    server.close();
  }
});

test("out-of-stock product -> 409 out_of_stock", async () => {
  const { server, baseUrl } = startServer();
  const product = getProductById(OUT_OF_STOCK_ID)!;
  assert.equal(product.inStock, false, "fixture product must be out of stock");
  try {
    const { status, json } = await request(baseUrl, "POST", "/cart/items", {
      body: { productId: OUT_OF_STOCK_ID, quantity: 1 },
    });
    assert.equal(status, 409);
    assert.equal(json.code, "out_of_stock");
  } finally {
    server.close();
  }
});

test("unknown productId -> 404", async () => {
  const { server, baseUrl } = startServer();
  try {
    const { status, json } = await request(baseUrl, "POST", "/cart/items", {
      body: { productId: "does-not-exist", quantity: 1 },
    });
    assert.equal(status, 404);
    assert.equal(json.code, "product_not_found");
  } finally {
    server.close();
  }
});

test("quantity bounds: 0 and 11 -> 422", async () => {
  const { server, baseUrl } = startServer();
  try {
    const low = await request(baseUrl, "POST", "/cart/items", {
      body: { productId: INSTOCK_A, quantity: 0 },
    });
    assert.equal(low.status, 422);
    assert.equal(low.json.code, "invalid_quantity");

    const high = await request(baseUrl, "POST", "/cart/items", {
      body: { productId: INSTOCK_A, quantity: 11 },
    });
    assert.equal(high.status, 422);
    assert.equal(high.json.code, "invalid_quantity");
  } finally {
    server.close();
  }
});

test("PATCH /cart/items/:productId updates quantity; 0 removes the line", async () => {
  const { server, baseUrl } = startServer();
  const session = randomUUID();
  try {
    await request(baseUrl, "POST", "/cart/items", {
      session,
      body: { productId: INSTOCK_A, quantity: 2 },
    });

    const updated = await request(baseUrl, "PATCH", `/cart/items/${INSTOCK_A}`, {
      session,
      body: { quantity: 5 },
    });
    assert.equal(updated.status, 200);
    const updatedCart = updated.json as Cart;
    assert.equal(updatedCart.lines[0].quantity, 5);

    const removed = await request(baseUrl, "PATCH", `/cart/items/${INSTOCK_A}`, {
      session,
      body: { quantity: 0 },
    });
    assert.equal(removed.status, 200);
    const removedCart = removed.json as Cart;
    assert.equal(removedCart.lines.length, 0);
  } finally {
    server.close();
  }
});

test("DELETE /cart/items/:productId removes the line", async () => {
  const { server, baseUrl } = startServer();
  const session = randomUUID();
  try {
    await request(baseUrl, "POST", "/cart/items", {
      session,
      body: { productId: INSTOCK_A, quantity: 1 },
    });
    const { status, json } = await request(baseUrl, "DELETE", `/cart/items/${INSTOCK_A}`, {
      session,
    });
    assert.equal(status, 200);
    assert.equal((json as Cart).lines.length, 0);
  } finally {
    server.close();
  }
});

test("DELETE /cart clears the cart", async () => {
  const { server, baseUrl } = startServer();
  const session = randomUUID();
  try {
    await request(baseUrl, "POST", "/cart/items", {
      session,
      body: { productId: INSTOCK_A, quantity: 3 },
    });
    const { status, json } = await request(baseUrl, "DELETE", "/cart", { session });
    const cart = json as Cart;
    assert.equal(status, 200);
    assert.equal(cart.lines.length, 0);
    assert.equal(cart.total, 0);

    const after = await request(baseUrl, "GET", "/cart", { session });
    assert.equal((after.json as Cart).lines.length, 0);
  } finally {
    server.close();
  }
});
