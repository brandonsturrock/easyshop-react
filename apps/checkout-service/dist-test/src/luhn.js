"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.luhnCheck = luhnCheck;
/**
 * Standard Luhn checksum over a card number (whitespace/hyphens ignored).
 * Requires at least 12 digits so obviously-truncated input fails fast.
 */
function luhnCheck(rawCardNumber) {
    const digits = rawCardNumber.replace(/[\s-]/g, "");
    if (!/^\d{12,19}$/.test(digits))
        return false;
    let sum = 0;
    let shouldDouble = false;
    for (let i = digits.length - 1; i >= 0; i--) {
        let digit = digits.charCodeAt(i) - 48;
        if (shouldDouble) {
            digit *= 2;
            if (digit > 9)
                digit -= 9;
        }
        sum += digit;
        shouldDouble = !shouldDouble;
    }
    return sum % 10 === 0;
}
//# sourceMappingURL=luhn.js.map