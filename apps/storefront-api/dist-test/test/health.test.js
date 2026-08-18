"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = __importDefault(require("node:test"));
const app_js_1 = require("../src/app.js");
const helpers_js_1 = require("./helpers.js");
(0, node_test_1.default)("GET /health responds instantly with no artificial delay, even with all downstreams dead", async () => {
    // testConfig() defaults every downstream URL to a dead port.
    const config = await (0, helpers_js_1.testConfig)();
    const app = (0, app_js_1.createApp)(config);
    const server = await (0, helpers_js_1.startApp)(app);
    try {
        // Warm up the connection once so TCP/JIT startup cost isn't mistaken
        // for route latency, then take the best of several timed samples.
        await fetch(`${server.url}/health`);
        let best = Infinity;
        let lastBody;
        for (let i = 0; i < 5; i++) {
            const started = Date.now();
            const res = await fetch(`${server.url}/health`);
            const elapsed = Date.now() - started;
            best = Math.min(best, elapsed);
            strict_1.default.equal(res.status, 200);
            lastBody = (await res.json());
        }
        strict_1.default.ok(lastBody);
        strict_1.default.equal(lastBody.status, "ok");
        strict_1.default.equal(lastBody.service, "storefront-api");
        strict_1.default.equal(typeof lastBody.uptime, "number");
        strict_1.default.ok(best < 20, `expected /health under 20ms, best of 5 was ${best}ms`);
    }
    finally {
        await server.close();
    }
});
//# sourceMappingURL=health.test.js.map