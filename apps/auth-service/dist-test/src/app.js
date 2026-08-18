"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const shared_1 = require("@easyshop/shared");
const users_js_1 = require("./users.js");
const sessions_js_1 = require("./sessions.js");
const logger = (0, shared_1.createLogger)("auth-service");
const LOGIN_DEFAULTS = { mean: 240, stdDev: 70, min: 120, max: 600 };
const SESSION_DEFAULTS = { mean: 40, stdDev: 15, min: 15, max: 110 };
function bearerToken(req) {
    const header = req.headers.authorization;
    if (typeof header !== "string")
        return undefined;
    const match = /^Bearer\s+(.+)$/i.exec(header.trim());
    return match ? match[1] : undefined;
}
/**
 * Builds a fresh Express app. Latency configs, the LRU session cap, and the
 * demo password are read from process.env at call time (not module load
 * time) so tests can tune them per-suite by setting env vars before calling
 * createApp().
 */
function createApp() {
    const app = (0, express_1.default)();
    app.disable("x-powered-by");
    app.use(express_1.default.json());
    const maxSessions = Number(process.env.SESSION_LRU_MAX ?? "5000");
    const sessions = new sessions_js_1.SessionStore(Number.isFinite(maxSessions) && maxSessions > 0 ? maxSessions : 5000);
    // GET /health — mounted before any latency middleware, no artificial delay.
    app.get("/health", (_req, res) => {
        res.json({ status: "ok", service: "auth-service", uptime: process.uptime() });
    });
    const loginDelay = (0, shared_1.latencyMiddleware)((0, shared_1.latencyFromEnv)("LAT_AUTH_LOGIN", LOGIN_DEFAULTS));
    const sessionDelay = (0, shared_1.latencyMiddleware)((0, shared_1.latencyFromEnv)("LAT_AUTH_SESSION", SESSION_DEFAULTS));
    app.post("/login", loginDelay, (req, res) => {
        const demoPassword = process.env.AUTH_DEMO_PASSWORD ?? "easyshop";
        const { email, password } = (req.body ?? {});
        const user = typeof email === "string" ? (0, users_js_1.getUserByEmail)(email) : undefined;
        const passwordOk = typeof password === "string" && password === demoPassword;
        // Same branch shape (and same latency middleware) for both the
        // unknown-email and wrong-password cases, so there is no user
        // enumeration by response content or timing.
        if (!user || !passwordOk) {
            logger.warn("login failed", { email: typeof email === "string" ? email : undefined });
            const body = {
                code: "invalid_credentials",
                message: "Incorrect email or password",
                status: 401,
            };
            res.status(401).json(body);
            return;
        }
        const token = sessions.create(user.id);
        const body = { token, user };
        res.json(body);
    });
    app.post("/logout", sessionDelay, (req, res) => {
        const token = bearerToken(req);
        if (token) {
            sessions.delete(token);
        }
        res.status(204).end();
    });
    app.get("/session", sessionDelay, (req, res) => {
        const token = bearerToken(req);
        const record = token ? sessions.get(token) : undefined;
        const owner = record ? (0, users_js_1.getUserById)(record.userId) : undefined;
        if (!owner) {
            const body = { authenticated: false };
            res.status(200).json(body);
            return;
        }
        const body = { authenticated: true, user: owner };
        res.status(200).json(body);
    });
    return app;
}
//# sourceMappingURL=app.js.map