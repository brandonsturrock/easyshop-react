"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchHandler = searchHandler;
const asyncHandler_js_1 = require("../lib/asyncHandler.js");
const downstream_js_1 = require("../lib/downstream.js");
const query_js_1 = require("../lib/query.js");
const SEARCH_QUERY_KEYS = ["q", "sort", "page", "pageSize"];
function searchHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const qs = (0, query_js_1.forwardQuery)(req.query, SEARCH_QUERY_KEYS);
        const result = await (0, downstream_js_1.callService)("catalog-service", req, `${config.catalogServiceUrl}/search${qs}`);
        res.json(result);
    });
}
//# sourceMappingURL=search.js.map