"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = __importDefault(require("node:test"));
const app_js_1 = require("../src/app.js");
const helpers_js_1 = require("./helpers.js");
(0, node_test_1.default)("connection refused downstream becomes 502 upstream_unavailable", async () => {
    const config = await (0, helpers_js_1.testConfig)();
    const app = (0, app_js_1.createApp)(config);
    const server = await (0, helpers_js_1.startApp)(app);
    try {
        const res = await fetch(`${server.url}/api/categories`);
        strict_1.default.equal(res.status, 502);
        const body = (await res.json());
        strict_1.default.equal(body.code, "upstream_unavailable");
        strict_1.default.equal(body.status, 502);
        strict_1.default.equal(typeof body.message, "string");
        strict_1.default.equal(body.stack, undefined, "must not leak a stack trace");
    }
    finally {
        await server.close();
    }
});
(0, node_test_1.default)("unmatched /api/* route returns a 404 ApiError", async () => {
    const config = await (0, helpers_js_1.testConfig)();
    const app = (0, app_js_1.createApp)(config);
    const server = await (0, helpers_js_1.startApp)(app);
    try {
        const res = await fetch(`${server.url}/api/nope`);
        strict_1.default.equal(res.status, 404);
        const body = (await res.json());
        strict_1.default.equal(body.code, "not_found");
        strict_1.default.equal(body.status, 404);
    }
    finally {
        await server.close();
    }
});
//# sourceMappingURL=upstream-unavailable.test.js.map