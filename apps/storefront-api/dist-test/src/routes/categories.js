"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listCategoriesHandler = listCategoriesHandler;
exports.getCategoryHandler = getCategoryHandler;
exports.listCategoryProductsHandler = listCategoryProductsHandler;
const asyncHandler_js_1 = require("../lib/asyncHandler.js");
const downstream_js_1 = require("../lib/downstream.js");
const query_js_1 = require("../lib/query.js");
function listCategoriesHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const categories = await (0, downstream_js_1.callService)("catalog-service", req, `${config.catalogServiceUrl}/categories`);
        res.json(categories);
    });
}
function getCategoryHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const slug = encodeURIComponent(req.params.slug);
        const category = await (0, downstream_js_1.callService)("catalog-service", req, `${config.catalogServiceUrl}/categories/${slug}`);
        res.json(category);
    });
}
const LIST_QUERY_KEYS = ["sort", "page", "pageSize", "minPrice", "maxPrice", "minRating"];
function listCategoryProductsHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const slug = encodeURIComponent(req.params.slug);
        const qs = (0, query_js_1.forwardQuery)(req.query, LIST_QUERY_KEYS);
        const result = await (0, downstream_js_1.callService)("catalog-service", req, `${config.catalogServiceUrl}/categories/${slug}/products${qs}`);
        res.json(result);
    });
}
//# sourceMappingURL=categories.js.map