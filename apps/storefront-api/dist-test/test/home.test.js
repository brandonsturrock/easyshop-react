"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = __importDefault(require("node:test"));
const app_js_1 = require("../src/app.js");
const helpers_js_1 = require("./helpers.js");
(0, node_test_1.default)("GET /api/home issues its two catalog calls concurrently", async () => {
    const timings = {};
    const catalog = await (0, helpers_js_1.startStub)(async (req, res) => {
        if (req.path === "/merchandising") {
            const start = Date.now();
            await (0, helpers_js_1.delay)(80);
            timings.merchandising = { start, end: Date.now() };
            (0, helpers_js_1.sendJson)(res, 200, { featured: [], newArrivals: [], bestSellers: [] });
            return;
        }
        if (req.path === "/categories") {
            const start = Date.now();
            await (0, helpers_js_1.delay)(80);
            timings.categories = { start, end: Date.now() };
            (0, helpers_js_1.sendJson)(res, 200, []);
            return;
        }
        (0, helpers_js_1.sendJson)(res, 404, { code: "not_found", message: "no route", status: 404 });
    });
    const config = await (0, helpers_js_1.testConfig)({ catalogServiceUrl: catalog.url });
    const app = (0, app_js_1.createApp)(config);
    const server = await (0, helpers_js_1.startApp)(app);
    try {
        const res = await fetch(`${server.url}/api/home`);
        strict_1.default.equal(res.status, 200);
        const body = await res.json();
        strict_1.default.deepEqual(body, {
            featured: [],
            newArrivals: [],
            bestSellers: [],
            categories: [],
        });
        // Both calls were made.
        strict_1.default.ok(timings.merchandising, "merchandising call was not made");
        strict_1.default.ok(timings.categories, "categories call was not made");
        // Overlap proves concurrency: each call's start is before the other's end.
        strict_1.default.ok(timings.merchandising.start < timings.categories.end, "merchandising did not overlap with categories");
        strict_1.default.ok(timings.categories.start < timings.merchandising.end, "categories did not overlap with merchandising");
    }
    finally {
        await server.close();
        await catalog.close();
    }
});
//# sourceMappingURL=home.test.js.map