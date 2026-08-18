"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateCheckout = validateCheckout;
const luhn_js_1 = require("./luhn.js");
/**
 * Validates `CheckoutValidateRequest` as defined in @easyshop/shared:
 *   { shippingAddress: Address; payment: Pick<PaymentDetails, "cardNumber"|"expMonth"|"expYear"> }
 *
 * Note: the shared request shape carries no email field and no CVV field
 * (payment is a Pick that excludes `cvc`), so this validates what's
 * actually present — address field completeness, card number Luhn check,
 * and future expiry — rather than the full field list a payment form might
 * suggest. See build report for the deviation this implies.
 */
function validateCheckout(body) {
    const errors = {};
    const address = body.shippingAddress;
    if (!address || typeof address !== "object") {
        errors["shippingAddress"] = "shipping address is required";
    }
    else {
        const requiredFields = [
            ["fullName", "shippingAddress.fullName"],
            ["line1", "shippingAddress.line1"],
            ["city", "shippingAddress.city"],
            ["state", "shippingAddress.state"],
            ["postalCode", "shippingAddress.postalCode"],
            ["country", "shippingAddress.country"],
        ];
        for (const [field, errorKey] of requiredFields) {
            const value = address[field];
            if (typeof value !== "string" || value.trim().length === 0) {
                errors[errorKey] = "is required";
            }
        }
    }
    const payment = body.payment;
    if (!payment || typeof payment !== "object") {
        errors["payment"] = "payment details are required";
    }
    else {
        const cardNumber = payment.cardNumber;
        if (typeof cardNumber !== "string" || !(0, luhn_js_1.luhnCheck)(cardNumber)) {
            errors["payment.cardNumber"] = "card number is invalid";
        }
        const expMonth = payment.expMonth;
        const expYear = payment.expYear;
        if (typeof expMonth !== "number" ||
            typeof expYear !== "number" ||
            !Number.isInteger(expMonth) ||
            !Number.isInteger(expYear) ||
            expMonth < 1 ||
            expMonth > 12) {
            errors["payment.expiry"] = "expiry date is invalid";
        }
        else {
            const now = new Date();
            // Card is valid through the end of its expiry month.
            const expiresAt = new Date(Date.UTC(expYear, expMonth, 1));
            if (expiresAt.getTime() <= now.getTime()) {
                errors["payment.expiry"] = "card has expired";
            }
        }
    }
    if (Object.keys(errors).length > 0) {
        return { valid: false, errors };
    }
    return { valid: true };
}
//# sourceMappingURL=validate.js.map