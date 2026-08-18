"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.homeHandler = homeHandler;
const asyncHandler_js_1 = require("../lib/asyncHandler.js");
const downstream_js_1 = require("../lib/downstream.js");
/**
 * Parallel fan-out over catalog-service: merchandising rails and the
 * category list are fetched concurrently with Promise.all. Deliberate —
 * this is the endpoint meant to show up as concurrent spans in the trace.
 */
function homeHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const [merchandising, categories] = await Promise.all([
            (0, downstream_js_1.callService)("catalog-service", req, `${config.catalogServiceUrl}/merchandising`),
            (0, downstream_js_1.callService)("catalog-service", req, `${config.catalogServiceUrl}/categories`),
        ]);
        const body = {
            featured: merchandising.featured,
            newArrivals: merchandising.newArrivals,
            bestSellers: merchandising.bestSellers,
            categories,
        };
        res.json(body);
    });
}
//# sourceMappingURL=home.js.map