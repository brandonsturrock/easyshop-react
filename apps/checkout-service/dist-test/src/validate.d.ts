import type { CheckoutValidateRequest, CheckoutValidateResponse } from "@easyshop/shared";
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
export declare function validateCheckout(body: Partial<CheckoutValidateRequest>): CheckoutValidateResponse;
