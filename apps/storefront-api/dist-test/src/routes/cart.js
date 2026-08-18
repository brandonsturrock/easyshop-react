"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCartHandler = getCartHandler;
exports.addCartItemHandler = addCartItemHandler;
exports.updateCartItemHandler = updateCartItemHandler;
exports.removeCartItemHandler = removeCartItemHandler;
exports.applyPromoHandler = applyPromoHandler;
const asyncHandler_js_1 = require("../lib/asyncHandler.js");
const downstream_js_1 = require("../lib/downstream.js");
function getCartHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const cart = await (0, downstream_js_1.callService)("cart-service", req, `${config.cartServiceUrl}/cart`);
        res.json(cart);
    });
}
function addCartItemHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const cart = await (0, downstream_js_1.callService)("cart-service", req, `${config.cartServiceUrl}/cart/items`, {
            method: "POST",
            body: req.body,
        });
        res.json(cart);
    });
}
function updateCartItemHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const productId = encodeURIComponent(req.params.productId);
        const cart = await (0, downstream_js_1.callService)("cart-service", req, `${config.cartServiceUrl}/cart/items/${productId}`, { method: "PATCH", body: req.body });
        res.json(cart);
    });
}
function removeCartItemHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const productId = encodeURIComponent(req.params.productId);
        const cart = await (0, downstream_js_1.callService)("cart-service", req, `${config.cartServiceUrl}/cart/items/${productId}`, { method: "DELETE" });
        res.json(cart);
    });
}
function applyPromoHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const cart = await (0, downstream_js_1.callService)("cart-service", req, `${config.cartServiceUrl}/cart/promo`, {
            method: "POST",
            body: req.body,
        });
        res.json(cart);
    });
}
//# sourceMappingURL=cart.js.map