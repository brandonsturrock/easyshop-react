"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emptyState = emptyState;
exports.computeCart = computeCart;
function emptyState() {
    return { lines: [] };
}
/**
 * Computes a full `Cart` from session id + state, per BUILD-PLAN cart totals
 * formula:
 *   subtotal = sum(unitPrice * quantity)
 *   discount = SAVE10 ? round(10% of subtotal) : 0
 *   shipping = 0 if subtotal >= threshold or FREESHIP applied, else flat fee
 *              (waived entirely on an empty cart — nothing to ship)
 *   tax      = round(taxRate * (subtotal - discount))
 *   total    = subtotal - discount + shipping + tax
 */
function computeCart(sessionId, state, cfg) {
    const subtotal = state.lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const promo = state.promoCode;
    const discount = promo === "SAVE10" ? Math.round(subtotal * 0.1) : 0;
    const freeShipPromo = promo === "FREESHIP";
    let shipping = 0;
    if (state.lines.length > 0) {
        shipping = subtotal >= cfg.freeShippingThreshold || freeShipPromo ? 0 : cfg.flatShippingCents;
    }
    const tax = Math.round(cfg.taxRate * (subtotal - discount));
    const total = subtotal - discount + shipping + tax;
    return {
        id: sessionId,
        lines: state.lines,
        subtotal,
        discount,
        shipping,
        tax,
        total,
        promoCode: promo,
    };
}
//# sourceMappingURL=totals.js.map