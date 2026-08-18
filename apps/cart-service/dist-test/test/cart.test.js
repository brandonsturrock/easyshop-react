"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const node_crypto_1 = require("node:crypto");
const catalog_data_1 = require("@easyshop/catalog-data");
const index_js_1 = require("../src/index.js");
function startServer() {
    const app = (0, index_js_1.createApp)();
    const server = app.listen(0);
    const { port } = server.address();
    return { server, baseUrl: `http://127.0.0.1:${port}` };
}
async function request(baseUrl, method, path, opts = {}) {
    const headers = {};
    if (opts.session !== null) {
        headers["x-easyshop-session"] = opts.session ?? (0, node_crypto_1.randomUUID)();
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
(0, node_test_1.test)("GET /health returns ok with no session header required", async () => {
    const { server, baseUrl } = startServer();
    try {
        const res = await fetch(`${baseUrl}/health`);
        const body = (await res.json());
        strict_1.default.equal(res.status, 200);
        strict_1.default.equal(body.status, "ok");
        strict_1.default.equal(body.service, "cart-service");
        strict_1.default.equal(typeof body.uptime, "number");
    }
    finally {
        server.close();
    }
});
(0, node_test_1.test)("missing session header -> 400 missing_session", async () => {
    const { server, baseUrl } = startServer();
    try {
        const { status, json } = await request(baseUrl, "GET", "/cart", { session: null });
        strict_1.default.equal(status, 400);
        strict_1.default.equal(json.code, "missing_session");
    }
    finally {
        server.close();
    }
});
(0, node_test_1.test)("GET /cart with no prior state returns an empty cart", async () => {
    const { server, baseUrl } = startServer();
    try {
        const { status, json } = await request(baseUrl, "GET", "/cart");
        const cart = json;
        strict_1.default.equal(status, 200);
        strict_1.default.deepEqual(cart.lines, []);
        strict_1.default.equal(cart.subtotal, 0);
        strict_1.default.equal(cart.shipping, 0);
        strict_1.default.equal(cart.tax, 0);
        strict_1.default.equal(cart.total, 0);
    }
    finally {
        server.close();
    }
});
(0, node_test_1.test)("add item -> cart reflects the line and computed totals", async () => {
    const { server, baseUrl } = startServer();
    const session = (0, node_crypto_1.randomUUID)();
    try {
        const product = (0, catalog_data_1.getProductById)(INSTOCK_A);
        const { status, json } = await request(baseUrl, "POST", "/cart/items", {
            session,
            body: { productId: INSTOCK_A, quantity: 2 },
        });
        const cart = json;
        strict_1.default.equal(status, 200);
        strict_1.default.equal(cart.lines.length, 1);
        strict_1.default.equal(cart.lines[0].productId, INSTOCK_A);
        strict_1.default.equal(cart.lines[0].quantity, 2);
        strict_1.default.equal(cart.lines[0].unitPrice, product.price);
        strict_1.default.equal(cart.lines[0].lineTotal, product.price * 2);
        strict_1.default.equal(cart.subtotal, product.price * 2);
    }
    finally {
        server.close();
    }
});
(0, node_test_1.test)("totals math is computed correctly against a hand-computed case", async () => {
    const { server, baseUrl } = startServer();
    const session = (0, node_crypto_1.randomUUID)();
    try {
        const a = (0, catalog_data_1.getProductById)(INSTOCK_A);
        const b = (0, catalog_data_1.getProductById)(INSTOCK_B);
        await request(baseUrl, "POST", "/cart/items", {
            session,
            body: { productId: INSTOCK_A, quantity: 1 },
        });
        const { json } = await request(baseUrl, "POST", "/cart/items", {
            session,
            body: { productId: INSTOCK_B, quantity: 3 },
        });
        const cart = json;
        const expectedSubtotal = a.price * 1 + b.price * 3;
        const expectedDiscount = 0;
        const expectedShipping = expectedSubtotal >= 7500 ? 0 : 599;
        const expectedTax = Math.round(0.0875 * (expectedSubtotal - expectedDiscount));
        const expectedTotal = expectedSubtotal - expectedDiscount + expectedShipping + expectedTax;
        strict_1.default.equal(cart.subtotal, expectedSubtotal);
        strict_1.default.equal(cart.discount, expectedDiscount);
        strict_1.default.equal(cart.shipping, expectedShipping);
        strict_1.default.equal(cart.tax, expectedTax);
        strict_1.default.equal(cart.total, expectedTotal);
    }
    finally {
        server.close();
    }
});
(0, node_test_1.test)("free-shipping threshold boundary: subtotal >= 7500 waives shipping, below charges 599", async () => {
    const { server, baseUrl } = startServer();
    try {
        // Session A: get subtotal just under 7500.
        const sessionUnder = (0, node_crypto_1.randomUUID)();
        const a = (0, catalog_data_1.getProductById)(INSTOCK_A);
        // Choose quantity to land under threshold; addItems allow max 10 per call so add twice if needed.
        let qty = Math.max(1, Math.floor(7499 / a.price));
        qty = Math.min(qty, 10);
        const underRes = await request(baseUrl, "POST", "/cart/items", {
            session: sessionUnder,
            body: { productId: INSTOCK_A, quantity: qty },
        });
        const underCart = underRes.json;
        if (underCart.subtotal < 7500) {
            strict_1.default.equal(underCart.shipping, 599);
        }
        // Session B: push subtotal at/above 7500 via FREESHIP-independent quantity.
        const sessionOver = (0, node_crypto_1.randomUUID)();
        const b = (0, catalog_data_1.getProductById)(INSTOCK_B);
        const neededQty = Math.min(10, Math.ceil(7500 / b.price));
        const overRes = await request(baseUrl, "POST", "/cart/items", {
            session: sessionOver,
            body: { productId: INSTOCK_B, quantity: neededQty },
        });
        const overCart = overRes.json;
        if (overCart.subtotal >= 7500) {
            strict_1.default.equal(overCart.shipping, 0);
        }
    }
    finally {
        server.close();
    }
});
(0, node_test_1.test)("SAVE10 applies a 10% discount off subtotal", async () => {
    const { server, baseUrl } = startServer();
    const session = (0, node_crypto_1.randomUUID)();
    try {
        await request(baseUrl, "POST", "/cart/items", {
            session,
            body: { productId: INSTOCK_A, quantity: 2 },
        });
        const { status, json } = await request(baseUrl, "POST", "/cart/promo", {
            session,
            body: { promoCode: "save10" },
        });
        const cart = json;
        strict_1.default.equal(status, 200);
        strict_1.default.equal(cart.promoCode, "SAVE10");
        strict_1.default.equal(cart.discount, Math.round(cart.subtotal * 0.1));
    }
    finally {
        server.close();
    }
});
(0, node_test_1.test)("FREESHIP zeroes shipping regardless of subtotal", async () => {
    const { server, baseUrl } = startServer();
    const session = (0, node_crypto_1.randomUUID)();
    try {
        await request(baseUrl, "POST", "/cart/items", {
            session,
            body: { productId: INSTOCK_A, quantity: 1 },
        });
        const { json } = await request(baseUrl, "POST", "/cart/promo", {
            session,
            body: { promoCode: "FREESHIP" },
        });
        const cart = json;
        strict_1.default.equal(cart.shipping, 0);
    }
    finally {
        server.close();
    }
});
(0, node_test_1.test)("invalid promo code -> 422 invalid_promo", async () => {
    const { server, baseUrl } = startServer();
    const session = (0, node_crypto_1.randomUUID)();
    try {
        const { status, json } = await request(baseUrl, "POST", "/cart/promo", {
            session,
            body: { promoCode: "NOTREAL" },
        });
        strict_1.default.equal(status, 422);
        strict_1.default.equal(json.code, "invalid_promo");
    }
    finally {
        server.close();
    }
});
(0, node_test_1.test)("out-of-stock product -> 409 out_of_stock", async () => {
    const { server, baseUrl } = startServer();
    const product = (0, catalog_data_1.getProductById)(OUT_OF_STOCK_ID);
    strict_1.default.equal(product.inStock, false, "fixture product must be out of stock");
    try {
        const { status, json } = await request(baseUrl, "POST", "/cart/items", {
            body: { productId: OUT_OF_STOCK_ID, quantity: 1 },
        });
        strict_1.default.equal(status, 409);
        strict_1.default.equal(json.code, "out_of_stock");
    }
    finally {
        server.close();
    }
});
(0, node_test_1.test)("unknown productId -> 404", async () => {
    const { server, baseUrl } = startServer();
    try {
        const { status, json } = await request(baseUrl, "POST", "/cart/items", {
            body: { productId: "does-not-exist", quantity: 1 },
        });
        strict_1.default.equal(status, 404);
        strict_1.default.equal(json.code, "product_not_found");
    }
    finally {
        server.close();
    }
});
(0, node_test_1.test)("quantity bounds: 0 and 11 -> 422", async () => {
    const { server, baseUrl } = startServer();
    try {
        const low = await request(baseUrl, "POST", "/cart/items", {
            body: { productId: INSTOCK_A, quantity: 0 },
        });
        strict_1.default.equal(low.status, 422);
        strict_1.default.equal(low.json.code, "invalid_quantity");
        const high = await request(baseUrl, "POST", "/cart/items", {
            body: { productId: INSTOCK_A, quantity: 11 },
        });
        strict_1.default.equal(high.status, 422);
        strict_1.default.equal(high.json.code, "invalid_quantity");
    }
    finally {
        server.close();
    }
});
(0, node_test_1.test)("PATCH /cart/items/:productId updates quantity; 0 removes the line", async () => {
    const { server, baseUrl } = startServer();
    const session = (0, node_crypto_1.randomUUID)();
    try {
        await request(baseUrl, "POST", "/cart/items", {
            session,
            body: { productId: INSTOCK_A, quantity: 2 },
        });
        const updated = await request(baseUrl, "PATCH", `/cart/items/${INSTOCK_A}`, {
            session,
            body: { quantity: 5 },
        });
        strict_1.default.equal(updated.status, 200);
        const updatedCart = updated.json;
        strict_1.default.equal(updatedCart.lines[0].quantity, 5);
        const removed = await request(baseUrl, "PATCH", `/cart/items/${INSTOCK_A}`, {
            session,
            body: { quantity: 0 },
        });
        strict_1.default.equal(removed.status, 200);
        const removedCart = removed.json;
        strict_1.default.equal(removedCart.lines.length, 0);
    }
    finally {
        server.close();
    }
});
(0, node_test_1.test)("DELETE /cart/items/:productId removes the line", async () => {
    const { server, baseUrl } = startServer();
    const session = (0, node_crypto_1.randomUUID)();
    try {
        await request(baseUrl, "POST", "/cart/items", {
            session,
            body: { productId: INSTOCK_A, quantity: 1 },
        });
        const { status, json } = await request(baseUrl, "DELETE", `/cart/items/${INSTOCK_A}`, {
            session,
        });
        strict_1.default.equal(status, 200);
        strict_1.default.equal(json.lines.length, 0);
    }
    finally {
        server.close();
    }
});
(0, node_test_1.test)("DELETE /cart clears the cart", async () => {
    const { server, baseUrl } = startServer();
    const session = (0, node_crypto_1.randomUUID)();
    try {
        await request(baseUrl, "POST", "/cart/items", {
            session,
            body: { productId: INSTOCK_A, quantity: 3 },
        });
        const { status, json } = await request(baseUrl, "DELETE", "/cart", { session });
        const cart = json;
        strict_1.default.equal(status, 200);
        strict_1.default.equal(cart.lines.length, 0);
        strict_1.default.equal(cart.total, 0);
        const after = await request(baseUrl, "GET", "/cart", { session });
        strict_1.default.equal(after.json.lines.length, 0);
    }
    finally {
        server.close();
    }
});
//# sourceMappingURL=cart.test.js.map