/** e.g. "ES-8F3K2Q" — "ES-" + 6 uppercase alphanumeric characters. */
export declare function generateOrderId(): string;
/** Best-effort card brand detection from the IIN prefix, for the payment-sim call. */
export declare function detectCardBrand(cardNumber: string): string;
export declare function last4(cardNumber: string): string;
