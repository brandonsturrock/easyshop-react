"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recomputeTotals = recomputeTotals;
/**
 * Same totals formula as cart-service (kept in sync deliberately — see
 * BUILD-PLAN cart totals rule): subtotal = sum(unitPrice*quantity); SAVE10
 * gives 10% off; shipping is free at/above the threshold or with FREESHIP,
 * else a flat fee (waived on an empty line set); tax is a flat rate off
 * (subtotal - discount); total sums it all up.
 */
function recomputeTotals(lines, promoCode, cfg) {
    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const discount = promoCode === "SAVE10" ? Math.round(subtotal * 0.1) : 0;
    const freeShipPromo = promoCode === "FREESHIP";
    let shipping = 0;
    if (lines.length > 0) {
        shipping = subtotal >= cfg.freeShippingThreshold || freeShipPromo ? 0 : cfg.flatShippingCents;
    }
    const tax = Math.round(cfg.taxRate * (subtotal - discount));
    const total = subtotal - discount + shipping + tax;
    return { subtotal, discount, shipping, tax, total };
}
//# sourceMappingURL=totals.js.map