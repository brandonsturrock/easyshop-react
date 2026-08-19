import type { OrderSummary } from "@easyshop/shared";
import { api } from "../../lib/apiClient";

export function fetchOrders(signal?: AbortSignal): Promise<OrderSummary[]> {
  return api.get<OrderSummary[]>("/orders", signal);
}
