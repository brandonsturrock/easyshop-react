import type { Cart, CartLine } from "@easyshop/shared";
/** In-memory per-session cart state. Totals are always derived, never stored. */
export interface CartState {
    lines: CartLine[];
    promoCode?: string;
}
export declare function emptyState(): CartState;
export interface TotalsConfig {
    /** Fraction, e.g. 0.0875 for 8.75%. */
    taxRate: number;
    /** Cents. Subtotal at or above this waives shipping. */
    freeShippingThreshold: number;
    /** Cents. Flat shipping fee when not free. */
    flatShippingCents: number;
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
export declare function computeCart(sessionId: string, state: CartState, cfg: TotalsConfig): Cart;
