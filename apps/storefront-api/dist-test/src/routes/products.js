"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getProductHandler = getProductHandler;
const asyncHandler_js_1 = require("../lib/asyncHandler.js");
const downstream_js_1 = require("../lib/downstream.js");
/**
 * Two catalog calls, run in parallel: the product detail and the related
 * products for the same slug. Merged into ProductDetailResponse.
 */
function getProductHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const slug = encodeURIComponent(req.params.slug);
        const [product, related] = await Promise.all([
            (0, downstream_js_1.callService)("catalog-service", req, `${config.catalogServiceUrl}/products/${slug}`),
            (0, downstream_js_1.callService)("catalog-service", req, `${config.catalogServiceUrl}/related/${slug}?limit=4`),
        ]);
        const body = { product, related };
        res.json(body);
    });
}
//# sourceMappingURL=products.js.map