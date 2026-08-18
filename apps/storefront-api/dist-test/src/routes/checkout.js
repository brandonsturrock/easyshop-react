"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateHandler = validateHandler;
exports.submitHandler = submitHandler;
exports.listOrdersHandler = listOrdersHandler;
exports.getOrderHandler = getOrderHandler;
const asyncHandler_js_1 = require("../lib/asyncHandler.js");
const downstream_js_1 = require("../lib/downstream.js");
function validateHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const result = await (0, downstream_js_1.callService)("checkout-service", req, `${config.checkoutServiceUrl}/validate`, { method: "POST", body: req.body });
        res.json(result);
    });
}
function submitHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const result = await (0, downstream_js_1.callService)("checkout-service", req, `${config.checkoutServiceUrl}/submit`, { method: "POST", body: req.body });
        res.json(result);
    });
}
function listOrdersHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const orders = await (0, downstream_js_1.callService)("checkout-service", req, `${config.checkoutServiceUrl}/orders`);
        res.json(orders);
    });
}
function getOrderHandler(config) {
    return (0, asyncHandler_js_1.asyncHandler)(async (req, res) => {
        const id = encodeURIComponent(req.params.id);
        const order = await (0, downstream_js_1.callService)("checkout-service", req, `${config.checkoutServiceUrl}/orders/${id}`);
        res.json(order);
    });
}
//# sourceMappingURL=checkout.js.map