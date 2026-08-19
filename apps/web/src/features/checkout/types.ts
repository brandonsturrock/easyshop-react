import type { Address, PaymentDetails } from "@easyshop/shared";

export type Step = "shipping" | "payment" | "review";

export const STEPS: { id: Step; label: string }[] = [
  { id: "shipping", label: "Shipping" },
  { id: "payment", label: "Payment" },
  { id: "review", label: "Review" },
];

/** Prefilled with a valid demo address + a Luhn-valid test card. */
export const initialAddress: Address = {
  fullName: "Ava Chen",
  line1: "418 Larkspur Lane",
  line2: "",
  city: "Portland",
  state: "OR",
  postalCode: "97204",
  country: "US",
  phone: "503-555-0142",
};

export const initialPayment: PaymentDetails = {
  cardNumber: "4242424242424242",
  expMonth: 12,
  expYear: new Date().getFullYear() + 2,
  cvc: "123",
  nameOnCard: "Ava Chen",
};

/**
 * checkout-service returns errors keyed by dotted path
 * ("shippingAddress.city", "payment.cardNumber"). Turn that into the flat
 * field keys the form inputs use.
 */
export function fieldErrors(errors: Record<string, string> | undefined): Record<string, string> {
  if (!errors) return {};
  const out: Record<string, string> = {};
  for (const [key, message] of Object.entries(errors)) {
    const field = key.includes(".") ? key.slice(key.indexOf(".") + 1) : key;
    out[field] = message.startsWith("is ") ? `This field ${message}` : message;
  }
  return out;
}
