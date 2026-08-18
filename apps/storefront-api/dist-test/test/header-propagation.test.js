"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = __importDefault(require("node:test"));
const app_js_1 = require("../src/app.js");
const helpers_js_1 = require("./helpers.js");
/**
 * The most important test in the package: proves that x-easyshop-session,
 * traceparent, and any x-dynatrace* header on the inbound request reach the
 * downstream service unchanged. This is what lets Dynatrace stitch the
 * distributed trace across the BFF hop.
 */
(0, node_test_1.default)("propagates x-easyshop-session, traceparent, and x-dynatrace headers to the downstream call", async () => {
    const catalog = await (0, helpers_js_1.startStub)((_req, res) => {
        (0, helpers_js_1.sendJson)(res, 200, []);
    });
    const config = await (0, helpers_js_1.testConfig)({ catalogServiceUrl: catalog.url });
    const app = (0, app_js_1.createApp)(config);
    const server = await (0, helpers_js_1.startApp)(app);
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
        strict_1.default.equal(res.status, 200);
        strict_1.default.equal(catalog.requests.length, 1);
        const downstreamHeaders = catalog.requests[0].headers;
        strict_1.default.equal(downstreamHeaders["x-easyshop-session"], sessionId);
        strict_1.default.equal(downstreamHeaders["traceparent"], traceparent);
        strict_1.default.equal(downstreamHeaders["tracestate"], tracestate);
        strict_1.default.equal(downstreamHeaders["x-dynatrace"], dynatraceValue);
    }
    finally {
        await server.close();
        await catalog.close();
    }
});
(0, node_test_1.default)("propagates headers on POST calls with a body too", async () => {
    const cart = await (0, helpers_js_1.startStub)((_req, res) => {
        (0, helpers_js_1.sendJson)(res, 200, { id: "cart-1", lines: [], subtotal: 0, discount: 0, shipping: 0, tax: 0, total: 0 });
    });
    const config = await (0, helpers_js_1.testConfig)({ cartServiceUrl: cart.url });
    const app = (0, app_js_1.createApp)(config);
    const server = await (0, helpers_js_1.startApp)(app);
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
        strict_1.default.equal(res.status, 200);
        strict_1.default.equal(cart.requests.length, 1);
        const downstreamHeaders = cart.requests[0].headers;
        strict_1.default.equal(downstreamHeaders["x-easyshop-session"], sessionId);
        strict_1.default.equal(downstreamHeaders["traceparent"], traceparent);
        strict_1.default.equal(downstreamHeaders["x-dynatrace-test"], "value-1");
        strict_1.default.deepEqual(cart.requests[0].body, { productId: "ele-001", quantity: 1 });
    }
    finally {
        await server.close();
        await cart.close();
    }
});
//# sourceMappingURL=header-propagation.test.js.map