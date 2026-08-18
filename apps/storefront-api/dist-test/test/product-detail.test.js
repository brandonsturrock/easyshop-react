"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = __importDefault(require("node:test"));
const app_js_1 = require("../src/app.js");
const helpers_js_1 = require("./helpers.js");
(0, node_test_1.default)("GET /api/products/:slug issues detail and related calls and merges them", async () => {
    const catalog = await (0, helpers_js_1.startStub)((req, res) => {
        if (req.path === "/products/wireless-headphones") {
            (0, helpers_js_1.sendJson)(res, 200, { id: "ele-001", slug: "wireless-headphones", name: "Wireless Headphones" });
            return;
        }
        if (req.path === "/related/wireless-headphones?limit=4") {
            (0, helpers_js_1.sendJson)(res, 200, [{ id: "ele-002", slug: "bluetooth-speaker", name: "Bluetooth Speaker" }]);
            return;
        }
        (0, helpers_js_1.sendJson)(res, 404, { code: "not_found", message: "no route", status: 404 });
    });
    const config = await (0, helpers_js_1.testConfig)({ catalogServiceUrl: catalog.url });
    const app = (0, app_js_1.createApp)(config);
    const server = await (0, helpers_js_1.startApp)(app);
    try {
        const res = await fetch(`${server.url}/api/products/wireless-headphones`);
        strict_1.default.equal(res.status, 200);
        const body = (await res.json());
        strict_1.default.equal(body.product.slug, "wireless-headphones");
        strict_1.default.equal(body.related.length, 1);
        strict_1.default.equal(body.related[0].slug, "bluetooth-speaker");
        const paths = catalog.requests.map((r) => r.path).sort();
        strict_1.default.deepEqual(paths, [
            "/products/wireless-headphones",
            "/related/wireless-headphones?limit=4",
        ]);
    }
    finally {
        await server.close();
        await catalog.close();
    }
});
//# sourceMappingURL=product-detail.test.js.map