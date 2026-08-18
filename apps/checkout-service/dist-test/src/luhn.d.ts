/**
 * Standard Luhn checksum over a card number (whitespace/hyphens ignored).
 * Requires at least 12 digits so obviously-truncated input fails fast.
 */
export declare function luhnCheck(rawCardNumber: string): boolean;
