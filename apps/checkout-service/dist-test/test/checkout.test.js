"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const node_http_1 = require("node:http");
const node_crypto_1 = require("node:crypto");
const luhn_js_1 = require("../src/luhn.js");
const index_js_1 = require("../src/index.js");
const SESSION = () => (0, node_crypto_1.randomUUID)();
async function readJsonBody(req) {
    const chunks = [];
    for await (const chunk of req)
        chunks.push(chunk);
    const text = Buffer.concat(chunks).toString("utf8");
    return text.length > 0 ? JSON.parse(text) : undefined;
}
function json(res, status, body) {
    const text = JSON.stringify(body);
    res.writeHead(status, { "content-type": "application/json" });
    res.end(text);
}
/** A minimal stub for one downstream service, recording every call it receives. */
function startStub(handler) {
    const calls = [];
    const server = (0, node_http_1.createServer)(async (req, res) => {
        const body = await readJsonBody(req);
        calls.push({ method: req.method ?? "", url: req.url ?? "", body });
        handler(req, res, body);
    });
    server.listen(0);
    const { port } = server.address();
    return { server, url: `http://127.0.0.1:${port}`, calls };
}
const PRODUCT_A = {
    id: "ele-002",
    slug: "noise-cancelling-earbuds",
    name: "Noise-Cancelling Earbuds",
    categoryId: "electronics",
    price: 17900,
    rating: 4.5,
    reviewCount: 900,
    shortDescription: "x",
    description: "x",
    specs: {},
    tags: [],
    inStock: true,
    image: "/images/products/noise-cancelling-earbuds.png",
};
function makeCart(overrides = {}) {
    const lines = overrides.lines ?? [
        {
            id: PRODUCT_A.id,
            productId: PRODUCT_A.id,
            slug: PRODUCT_A.slug,
            name: PRODUCT_A.name,
            image: PRODUCT_A.image,
            unitPrice: PRODUCT_A.price,
            quantity: 1,
            lineTotal: PRODUCT_A.price,
        },
    ];
    const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
    return {
        id: "cart",
        lines,
        subtotal,
        discount: 0,
        shipping: subtotal >= 7500 ? 0 : 599,
        tax: Math.round(0.0875 * subtotal),
        total: 0,
        ...overrides,
    };
}
const VALID_PAYMENT = { cardNumber: "4242424242424242", expMonth: 12, expYear: 2099, cvc: "123", nameOnCard: "Ava Chen" };
const VALID_ADDRESS = {
    fullName: "Ava Chen",
    line1: "1 Market St",
    city: "San Francisco",
    state: "CA",
    postalCode: "94105",
    country: "US",
};
/**
 * Boots checkout-service pointed at the given stub base URLs. Downstream
 * URLs and the validate-latency config are read from process.env at call
 * time (not cached at import), so setting them here before each request is
 * sufficient — tests use a fresh random session id each time, so the
 * module-level in-memory order store never collides across tests even
 * though `createApp()` shares it (matching production, where main() calls
 * createApp() exactly once).
 */
function startCheckout(env) {
    process.env.CART_SERVICE_URL = env.cartUrl;
    process.env.CATALOG_SERVICE_URL = env.catalogUrl;
    process.env.PAYMENT_SIM_URL = env.paymentUrl;
    process.env.LAT_CHECKOUT_VALIDATE_MEAN = "1";
    process.env.LAT_CHECKOUT_VALIDATE_STDDEV = "0";
    process.env.LAT_CHECKOUT_VALIDATE_MIN = "0";
    process.env.LAT_CHECKOUT_VALIDATE_MAX = "1";
    const app = (0, index_js_1.createApp)();
    const server = app.listen(0);
    const { port } = server.address();
    return { server, baseUrl: `http://127.0.0.1:${port}` };
}
async function post(baseUrl, path, session, body) {
    const res = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-easyshop-session": session },
        body: JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, json: text.length > 0 ? JSON.parse(text) : undefined };
}
(0, node_test_1.test)("luhnCheck accepts a valid test card and rejects an invalid one", () => {
    strict_1.default.equal((0, luhn_js_1.luhnCheck)("4242424242424242"), true);
    strict_1.default.equal((0, luhn_js_1.luhnCheck)("4242424242424241"), false);
});
(0, node_test_1.test)("POST /validate: valid address+card -> valid:true", async () => {
    const cart = startStub((_req, res) => json(res, 200, { lines: [] }));
    const catalog = startStub((_req, res) => json(res, 200, []));
    const payment = startStub((_req, res) => json(res, 200, {}));
    const { server, baseUrl } = await startCheckout({
        cartUrl: cart.url,
        catalogUrl: catalog.url,
        paymentUrl: payment.url,
    });
    try {
        const { status, json: body } = await post(baseUrl, "/validate", SESSION(), {
            shippingAddress: VALID_ADDRESS,
            payment: { cardNumber: "4242424242424242", expMonth: 12, expYear: 2099 },
        });
        strict_1.default.equal(status, 200);
        strict_1.default.equal(body.valid, true);
    }
    finally {
        server.close();
        cart.server.close();
        catalog.server.close();
        payment.server.close();
    }
});
(0, node_test_1.test)("POST /validate: bad Luhn card number -> valid:false with field error", async () => {
    const cart = startStub((_req, res) => json(res, 200, { lines: [] }));
    const catalog = startStub((_req, res) => json(res, 200, []));
    const payment = startStub((_req, res) => json(res, 200, {}));
    const { server, baseUrl } = await startCheckout({
        cartUrl: cart.url,
        catalogUrl: catalog.url,
        paymentUrl: payment.url,
    });
    try {
        const { status, json: body } = await post(baseUrl, "/validate", SESSION(), {
            shippingAddress: VALID_ADDRESS,
            payment: { cardNumber: "4242424242424241", expMonth: 12, expYear: 2099 },
        });
        strict_1.default.equal(status, 200);
        strict_1.default.equal(body.valid, false);
        strict_1.default.ok(body.errors["payment.cardNumber"]);
    }
    finally {
        server.close();
        cart.server.close();
        catalog.server.close();
        payment.server.close();
    }
});
(0, node_test_1.test)("POST /validate: expiry in the past fails validation", async () => {
    const cart = startStub((_req, res) => json(res, 200, { lines: [] }));
    const catalog = startStub((_req, res) => json(res, 200, []));
    const payment = startStub((_req, res) => json(res, 200, {}));
    const { server, baseUrl } = await startCheckout({
        cartUrl: cart.url,
        catalogUrl: catalog.url,
        paymentUrl: payment.url,
    });
    try {
        const { status, json: body } = await post(baseUrl, "/validate", SESSION(), {
            shippingAddress: VALID_ADDRESS,
            payment: { cardNumber: "4242424242424242", expMonth: 1, expYear: 2020 },
        });
        strict_1.default.equal(status, 200);
        strict_1.default.equal(body.valid, false);
        strict_1.default.ok(body.errors["payment.expiry"]);
    }
    finally {
        server.close();
        cart.server.close();
        catalog.server.close();
        payment.server.close();
    }
});
(0, node_test_1.test)("POST /submit: calls cart -> catalog -> payment in strict order, creates order, clears cart", async () => {
    const order = [];
    const cart = startStub((req, res) => {
        order.push(`cart:${req.method}`);
        if (req.method === "GET") {
            json(res, 200, makeCart());
        }
        else {
            json(res, 200, makeCart({ lines: [] }));
        }
    });
    const catalog = startStub((req, res) => {
        order.push(`catalog:${req.method}`);
        json(res, 200, [PRODUCT_A]);
    });
    const payment = startStub((req, res) => {
        order.push(`payment:${req.method}`);
        json(res, 200, {
            authorized: true,
            transactionId: "tx_abc123abc123abc123abc12",
            amount: 100,
            authorizedAt: new Date().toISOString(),
        });
    });
    const { server, baseUrl } = await startCheckout({
        cartUrl: cart.url,
        catalogUrl: catalog.url,
        paymentUrl: payment.url,
    });
    try {
        const { status, json: body } = await post(baseUrl, "/submit", SESSION(), {
            shippingAddress: VALID_ADDRESS,
            payment: VALID_PAYMENT,
        });
        strict_1.default.equal(status, 201);
        strict_1.default.match(body.order.id, /^ES-[A-Z0-9]{6}$/);
        strict_1.default.equal(body.order.status, "placed");
        // Call order must be cart (GET) -> catalog (POST) -> payment (POST) -> cart (DELETE).
        strict_1.default.deepEqual(order, ["cart:GET", "catalog:POST", "payment:POST", "cart:DELETE"]);
    }
    finally {
        server.close();
        cart.server.close();
        catalog.server.close();
        payment.server.close();
    }
});
(0, node_test_1.test)("POST /submit: empty cart -> 422 empty_cart, no downstream catalog/payment calls", async () => {
    const cart = startStub((req, res) => {
        if (req.method === "GET")
            json(res, 200, makeCart({ lines: [] }));
        else
            json(res, 200, makeCart({ lines: [] }));
    });
    const catalog = startStub((_req, res) => json(res, 200, []));
    const payment = startStub((_req, res) => json(res, 200, {}));
    const { server, baseUrl } = await startCheckout({
        cartUrl: cart.url,
        catalogUrl: catalog.url,
        paymentUrl: payment.url,
    });
    try {
        const { status, json: body } = await post(baseUrl, "/submit", SESSION(), {
            shippingAddress: VALID_ADDRESS,
            payment: VALID_PAYMENT,
        });
        strict_1.default.equal(status, 422);
        strict_1.default.equal(body.code, "empty_cart");
        strict_1.default.equal(catalog.calls.length, 0);
        strict_1.default.equal(payment.calls.length, 0);
    }
    finally {
        server.close();
        cart.server.close();
        catalog.server.close();
        payment.server.close();
    }
});
(0, node_test_1.test)("POST /submit: out-of-stock on re-validation -> 409, no order created, cart not cleared", async () => {
    const cart = startStub((req, res) => {
        if (req.method === "GET")
            json(res, 200, makeCart());
        else
            json(res, 200, makeCart());
    });
    const catalog = startStub((_req, res) => json(res, 200, [{ ...PRODUCT_A, inStock: false }]));
    const payment = startStub((_req, res) => json(res, 200, {}));
    const { server, baseUrl } = await startCheckout({
        cartUrl: cart.url,
        catalogUrl: catalog.url,
        paymentUrl: payment.url,
    });
    try {
        const session = SESSION();
        const { status, json: body } = await post(baseUrl, "/submit", session, {
            shippingAddress: VALID_ADDRESS,
            payment: VALID_PAYMENT,
        });
        strict_1.default.equal(status, 409);
        strict_1.default.equal(body.code, "out_of_stock");
        strict_1.default.equal(payment.calls.length, 0, "payment must not be called after an out-of-stock hit");
        const deleteCalls = cart.calls.filter((c) => c.method === "DELETE");
        strict_1.default.equal(deleteCalls.length, 0, "cart must not be cleared");
        const ordersRes = await fetch(`${baseUrl}/orders`, {
            headers: { "x-easyshop-session": session },
        });
        const orders = (await ordersRes.json());
        strict_1.default.equal(orders.length, 0, "no order should have been created");
    }
    finally {
        server.close();
        cart.server.close();
        catalog.server.close();
        payment.server.close();
    }
});
(0, node_test_1.test)("POST /submit: a 402 from payment-sim propagates as 402, no order created, cart not cleared", async () => {
    const cart = startStub((req, res) => {
        if (req.method === "GET")
            json(res, 200, makeCart());
        else
            json(res, 200, makeCart());
    });
    const catalog = startStub((_req, res) => json(res, 200, [PRODUCT_A]));
    const payment = startStub((_req, res) => json(res, 402, {
        code: "card_declined",
        message: "Your card was declined. Please try a different payment method.",
        status: 402,
    }));
    const { server, baseUrl } = await startCheckout({
        cartUrl: cart.url,
        catalogUrl: catalog.url,
        paymentUrl: payment.url,
    });
    try {
        const session = SESSION();
        const { status, json: body } = await post(baseUrl, "/submit", session, {
            shippingAddress: VALID_ADDRESS,
            payment: VALID_PAYMENT,
        });
        strict_1.default.equal(status, 402);
        strict_1.default.equal(body.code, "card_declined");
        const deleteCalls = cart.calls.filter((c) => c.method === "DELETE");
        strict_1.default.equal(deleteCalls.length, 0, "cart must not be cleared on payment failure");
        const ordersRes = await fetch(`${baseUrl}/orders`, {
            headers: { "x-easyshop-session": session },
        });
        const orders = (await ordersRes.json());
        strict_1.default.equal(orders.length, 0, "no order should have been created on payment failure");
    }
    finally {
        server.close();
        cart.server.close();
        catalog.server.close();
        payment.server.close();
    }
});
(0, node_test_1.test)("GET /orders and GET /orders/:id are session-scoped", async () => {
    const cart = startStub((req, res) => {
        if (req.method === "GET")
            json(res, 200, makeCart());
        else
            json(res, 200, makeCart({ lines: [] }));
    });
    const catalog = startStub((_req, res) => json(res, 200, [PRODUCT_A]));
    const payment = startStub((_req, res) => json(res, 200, {
        authorized: true,
        transactionId: "tx_abc123abc123abc123abc12",
        amount: 100,
        authorizedAt: new Date().toISOString(),
    }));
    const { server, baseUrl } = await startCheckout({
        cartUrl: cart.url,
        catalogUrl: catalog.url,
        paymentUrl: payment.url,
    });
    try {
        const sessionA = SESSION();
        const sessionB = SESSION();
        const { json: submitBody } = await post(baseUrl, "/submit", sessionA, {
            shippingAddress: VALID_ADDRESS,
            payment: VALID_PAYMENT,
        });
        const orderId = submitBody.order.id;
        const ordersA = (await (await fetch(`${baseUrl}/orders`, { headers: { "x-easyshop-session": sessionA } })).json());
        strict_1.default.equal(ordersA.length, 1);
        strict_1.default.equal(ordersA[0].id, orderId);
        const ordersB = (await (await fetch(`${baseUrl}/orders`, { headers: { "x-easyshop-session": sessionB } })).json());
        strict_1.default.equal(ordersB.length, 0);
        const notOwned = await fetch(`${baseUrl}/orders/${orderId}`, {
            headers: { "x-easyshop-session": sessionB },
        });
        strict_1.default.equal(notOwned.status, 404);
        const owned = await fetch(`${baseUrl}/orders/${orderId}`, {
            headers: { "x-easyshop-session": sessionA },
        });
        strict_1.default.equal(owned.status, 200);
    }
    finally {
        server.close();
        cart.server.close();
        catalog.server.close();
        payment.server.close();
    }
});
(0, node_test_1.test)("missing session header -> 400 missing_session", async () => {
    const cart = startStub((_req, res) => json(res, 200, { lines: [] }));
    const catalog = startStub((_req, res) => json(res, 200, []));
    const payment = startStub((_req, res) => json(res, 200, {}));
    const { server, baseUrl } = await startCheckout({
        cartUrl: cart.url,
        catalogUrl: catalog.url,
        paymentUrl: payment.url,
    });
    try {
        const res = await fetch(`${baseUrl}/orders`);
        const body = (await res.json());
        strict_1.default.equal(res.status, 400);
        strict_1.default.equal(body.code, "missing_session");
    }
    finally {
        server.close();
        cart.server.close();
        catalog.server.close();
        payment.server.close();
    }
});
//# sourceMappingURL=checkout.test.js.map