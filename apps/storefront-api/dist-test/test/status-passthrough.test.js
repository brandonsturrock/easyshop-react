"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = __importDefault(require("node:test"));
const app_js_1 = require("../src/app.js");
const helpers_js_1 = require("./helpers.js");
const CASES = [
    { status: 402, code: "card_declined" },
    { status: 401, code: "unauthorized" },
    { status: 404, code: "not_found" },
    { status: 503, code: "service_unavailable" },
];
for (const { status, code } of CASES) {
    (0, node_test_1.default)(`downstream ${status} passes through unchanged as ${status}`, async () => {
        const catalog = await (0, helpers_js_1.startStub)((_req, res) => {
            (0, helpers_js_1.sendJson)(res, status, { code, message: `downstream said ${status}`, status });
        });
        const config = await (0, helpers_js_1.testConfig)({ catalogServiceUrl: catalog.url });
        const app = (0, app_js_1.createApp)(config);
        const server = await (0, helpers_js_1.startApp)(app);
        try {
            const res = await fetch(`${server.url}/api/categories/electronics`);
            strict_1.default.equal(res.status, status, `expected BFF to return ${status}, got ${res.status}`);
            const body = (await res.json());
            strict_1.default.equal(body.status, status);
            strict_1.default.equal(body.code, code);
            strict_1.default.equal(typeof body.message, "string");
            strict_1.default.equal(body.stack, undefined, "must not leak a stack trace");
        }
        finally {
            await server.close();
            await catalog.close();
        }
    });
}
//# sourceMappingURL=status-passthrough.test.js.map