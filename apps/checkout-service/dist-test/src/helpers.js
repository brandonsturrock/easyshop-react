"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateOrderId = generateOrderId;
exports.detectCardBrand = detectCardBrand;
exports.last4 = last4;
const node_crypto_1 = require("node:crypto");
const ORDER_ID_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
/** e.g. "ES-8F3K2Q" — "ES-" + 6 uppercase alphanumeric characters. */
function generateOrderId() {
    const bytes = (0, node_crypto_1.randomBytes)(6);
    let suffix = "";
    for (let i = 0; i < 6; i++) {
        suffix += ORDER_ID_CHARS[bytes[i] % ORDER_ID_CHARS.length];
    }
    return `ES-${suffix}`;
}
/** Best-effort card brand detection from the IIN prefix, for the payment-sim call. */
function detectCardBrand(cardNumber) {
    const digits = cardNumber.replace(/[\s-]/g, "");
    if (/^4/.test(digits))
        return "visa";
    if (/^(5[1-5]|2[2-7])/.test(digits))
        return "mastercard";
    if (/^3[47]/.test(digits))
        return "amex";
    if (/^6(011|5)/.test(digits))
        return "discover";
    return "unknown";
}
function last4(cardNumber) {
    const digits = cardNumber.replace(/[\s-]/g, "");
    return digits.slice(-4);
}
//# sourceMappingURL=helpers.js.map