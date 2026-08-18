"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
// Fast latency for the whole suite.
process.env.LAT_AUTH_LOGIN_MEAN = "1";
process.env.LAT_AUTH_LOGIN_STDDEV = "0";
process.env.LAT_AUTH_LOGIN_MIN = "0";
process.env.LAT_AUTH_LOGIN_MAX = "5";
process.env.LAT_AUTH_SESSION_MEAN = "1";
process.env.LAT_AUTH_SESSION_STDDEV = "0";
process.env.LAT_AUTH_SESSION_MIN = "0";
process.env.LAT_AUTH_SESSION_MAX = "5";
process.env.AUTH_DEMO_PASSWORD = "easyshop";
const app_js_1 = require("../src/app.js");
let server;
let baseUrl;
(0, node_test_1.before)(async () => {
    const app = (0, app_js_1.createApp)();
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
});
(0, node_test_1.after)(async () => {
    await new Promise((resolve) => server.close(() => resolve()));
});
(0, node_test_1.test)("GET /health returns ok shape", async () => {
    const res = await fetch(`${baseUrl}/health`);
    strict_1.default.equal(res.status, 200);
    const body = (await res.json());
    strict_1.default.equal(body.status, "ok");
    strict_1.default.equal(body.service, "auth-service");
});
(0, node_test_1.test)("POST /login with correct credentials returns 200 + token shape", async () => {
    const res = await fetch(`${baseUrl}/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "ava.chen@example.com", password: "easyshop" }),
    });
    strict_1.default.equal(res.status, 200);
    const body = (await res.json());
    strict_1.default.match(body.token, /^[0-9a-f]{32}$/);
    strict_1.default.equal(body.user.email, "ava.chen@example.com");
    strict_1.default.equal(body.user.firstName, "Ava");
});
(0, node_test_1.test)("POST /login with wrong password returns 401 invalid_credentials", async () => {
    const res = await fetch(`${baseUrl}/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "ava.chen@example.com", password: "wrong" }),
    });
    strict_1.default.equal(res.status, 401);
    const body = (await res.json());
    strict_1.default.equal(body.code, "invalid_credentials");
});
(0, node_test_1.test)("POST /login with unknown email returns 401 invalid_credentials (same message)", async () => {
    const wrongPassword = await fetch(`${baseUrl}/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "ava.chen@example.com", password: "wrong" }),
    });
    const unknownEmail = await fetch(`${baseUrl}/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "nobody@example.com", password: "easyshop" }),
    });
    strict_1.default.equal(unknownEmail.status, 401);
    const wrongBody = (await wrongPassword.json());
    const unknownBody = (await unknownEmail.json());
    strict_1.default.equal(unknownBody.code, "invalid_credentials");
    strict_1.default.equal(unknownBody.message, wrongBody.message);
});
(0, node_test_1.test)("GET /session with a valid token reports authenticated", async () => {
    const login = await fetch(`${baseUrl}/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "marcus.webb@example.com", password: "easyshop" }),
    });
    const { token } = (await login.json());
    const res = await fetch(`${baseUrl}/session`, {
        headers: { authorization: `Bearer ${token}` },
    });
    strict_1.default.equal(res.status, 200);
    const body = (await res.json());
    strict_1.default.equal(body.authenticated, true);
    strict_1.default.equal(body.user?.email, "marcus.webb@example.com");
});
(0, node_test_1.test)("GET /session with no token is 200-anonymous, not 401", async () => {
    const res = await fetch(`${baseUrl}/session`);
    strict_1.default.equal(res.status, 200);
    const body = (await res.json());
    strict_1.default.equal(body.authenticated, false);
    strict_1.default.equal(body.user, undefined);
});
(0, node_test_1.test)("GET /session with a bogus token is 200-anonymous", async () => {
    const res = await fetch(`${baseUrl}/session`, {
        headers: { authorization: "Bearer 0000000000000000000000000000ff" },
    });
    strict_1.default.equal(res.status, 200);
    const body = (await res.json());
    strict_1.default.equal(body.authenticated, false);
});
(0, node_test_1.test)("logout invalidates the token; subsequent /session is no longer authenticated", async () => {
    const login = await fetch(`${baseUrl}/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "priya.patel@example.com", password: "easyshop" }),
    });
    const { token } = (await login.json());
    const authedBefore = await fetch(`${baseUrl}/session`, {
        headers: { authorization: `Bearer ${token}` },
    });
    strict_1.default.equal((await authedBefore.json()).authenticated, true);
    const logoutRes = await fetch(`${baseUrl}/logout`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
    });
    strict_1.default.equal(logoutRes.status, 204);
    const authedAfter = await fetch(`${baseUrl}/session`, {
        headers: { authorization: `Bearer ${token}` },
    });
    const afterBody = (await authedAfter.json());
    strict_1.default.equal(afterBody.authenticated, false);
});
//# sourceMappingURL=auth-service.test.js.map