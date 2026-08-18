"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.callService = callService;
const shared_1 = require("@easyshop/shared");
/**
 * The only sanctioned way for a storefront-api route handler to call a
 * downstream service. Always goes through `serviceFetch` and always
 * propagates the inbound session/trace headers via `propagateHeaders(req)`
 * so Dynatrace can stitch the distributed trace. Tags any thrown error with
 * the service name so the central error handler can log it.
 */
async function callService(service, req, url, opts = {}) {
    const headers = {
        ...(0, shared_1.propagateHeaders)(req),
        ...(opts.headers ?? {}),
    };
    try {
        return await (0, shared_1.serviceFetch)(url, { ...opts, headers });
    }
    catch (err) {
        if (err && typeof err === "object") {
            err.service = service;
        }
        throw err;
    }
}
//# sourceMappingURL=downstream.js.map