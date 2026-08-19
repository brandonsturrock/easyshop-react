import type {
  CheckoutSubmitRequest,
  CheckoutSubmitResponse,
  CheckoutValidateRequest,
  CheckoutValidateResponse,
  Order,
} from "@easyshop/shared";
import { api } from "../../lib/apiClient";

export function validateCheckout(
  body: CheckoutValidateRequest,
  signal?: AbortSignal,
): Promise<CheckoutValidateResponse> {
  return api.post<CheckoutValidateResponse>("/checkout/validate", body, signal);
}

export function submitCheckout(body: CheckoutSubmitRequest): Promise<CheckoutSubmitResponse> {
  return api.post<CheckoutSubmitResponse>("/checkout/submit", body);
}

export function fetchOrder(id: string, signal?: AbortSignal): Promise<Order> {
  return api.get<Order>(`/orders/${encodeURIComponent(id)}`, signal);
}
