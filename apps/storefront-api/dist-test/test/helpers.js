"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startStub = startStub;
exports.sendJson = sendJson;
exports.delay = delay;
exports.startApp = startApp;
exports.unreachableUrl = unreachableUrl;
exports.testConfig = testConfig;
const node_http_1 = __importDefault(require("node:http"));
function readBody(req) {
    return new Promise((resolve) => {
        let raw = "";
        req.on("data", (chunk) => {
            raw += chunk.toString("utf8");
        });
        req.on("end", () => {
            if (raw.length === 0) {
                resolve(undefined);
                return;
            }
            try {
                resolve(JSON.parse(raw));
            }
            catch {
                resolve(raw);
            }
        });
    });
}
/** Starts a tiny stub HTTP server on port 0, recording every request. */
async function startStub(respond) {
    const requests = [];
    const server = node_http_1.default.createServer((req, res) => {
        const startedAt = Date.now();
        void readBody(req).then(async (body) => {
            const recorded = {
                method: req.method ?? "GET",
                path: req.url ?? "/",
                headers: req.headers,
                body,
                startedAt,
                endedAt: startedAt,
            };
            requests.push(recorded);
            res.once("finish", () => {
                recorded.endedAt = Date.now();
            });
            await respond(recorded, res);
        });
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    return {
        url: `http://127.0.0.1:${addr.port}`,
        requests,
        close: () => new Promise((resolve) => server.close(() => resolve())),
    };
}
function sendJson(res, status, body) {
    const text = JSON.stringify(body);
    res.writeHead(status, { "content-type": "application/json" });
    res.end(text);
}
function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
/** Binds an Express app to port 0 and returns its base URL. */
async function startApp(app) {
    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    const addr = server.address();
    return {
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((resolve) => server.close(() => resolve())),
    };
}
/**
 * A closed port that refuses connections, for testing 502 handling. Bound
 * and immediately released so it's a real, valid, but unlistened port
 * (port 1 would fail fetch with "bad port" instead of ECONNREFUSED).
 */
async function unreachableUrl() {
    const server = node_http_1.default.createServer();
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    await new Promise((resolve) => server.close(() => resolve()));
    return `http://127.0.0.1:${addr.port}`;
}
let cachedUnreachable;
function getUnreachableUrl() {
    if (!cachedUnreachable) {
        cachedUnreachable = unreachableUrl();
    }
    return cachedUnreachable;
}
/** Builds an AppConfig for tests; unspecified services point at a dead port. */
async function testConfig(overrides = {}) {
    const dead = await getUnreachableUrl();
    return {
        port: 0,
        catalogServiceUrl: dead,
        authServiceUrl: dead,
        cartServiceUrl: dead,
        checkoutServiceUrl: dead,
        ...overrides,
    };
}
//# sourceMappingURL=helpers.js.map