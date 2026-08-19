"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchHandler = searchHandler;
const asyncHandler_js_1 = require("../lib/asyncHandler.js");
const downstream_js_1 = require("../lib/downstream.js");
const query_js_1 = require("../lib/query.js");
const SEARCH_QUERY_KEYS = ["q", "sort", "page", "pageSize"];
/**
 * catalog-service answers /search with a paged ProductListResult; the browser
 * contract is SearchResponse ({ results, total, query } — shared/types.ts).
 * The BFF is where that translation belongs.
 */
function searchHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const qs = (0, query_js_1.forwardQuery)(req.query, SEARCH_QUERY_KEYS);
        const result = await (0, downstream_js_1.callService)("catalog-service", req, `${config.catalogServiceUrl}/search${qs}`);
        const body = {
            results: result.items,
            total: result.total,
            query: typeof req.query.q === "string" ? req.query.q : "",
        };
        res.json(body);
    });
}
//# sourceMappingURL=search.js.map