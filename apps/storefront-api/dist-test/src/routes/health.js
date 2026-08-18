"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.healthHandler = healthHandler;
/**
 * No artificial latency, ever — mounted before the /api latency middleware.
 * Docker health checks and the acceptance script hit this directly.
 */
function healthHandler(_req, res) {
    res.json({
        status: "ok",
        service: "storefront-api",
        uptime: process.uptime(),
    });
}
//# sourceMappingURL=health.js.map