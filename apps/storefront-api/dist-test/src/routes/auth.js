"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loginHandler = loginHandler;
exports.logoutHandler = logoutHandler;
exports.sessionHandler = sessionHandler;
const asyncHandler_js_1 = require("../lib/asyncHandler.js");
const downstream_js_1 = require("../lib/downstream.js");
function loginHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const session = await (0, downstream_js_1.callService)("auth-service", req, `${config.authServiceUrl}/login`, { method: "POST", body: req.body });
        res.json(session);
    });
}
function logoutHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        await (0, downstream_js_1.callService)("auth-service", req, `${config.authServiceUrl}/logout`, {
            method: "POST",
        });
        res.status(204).end();
    });
}
/** GET /api/auth/session forwards the inbound bearer token, if any. */
function sessionHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const authorization = req.headers.authorization;
        const session = await (0, downstream_js_1.callService)("auth-service", req, `${config.authServiceUrl}/session`, { headers: authorization ? { authorization } : {} });
        res.json(session);
    });
}
//# sourceMappingURL=auth.js.map