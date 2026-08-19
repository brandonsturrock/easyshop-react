import type { AddCartItemRequest, ApplyPromoRequest, Cart, UpdateCartItemRequest } from "@easyshop/shared";
import { api } from "../../lib/apiClient";

export function fetchCart(signal?: AbortSignal): Promise<Cart> {
  return api.get<Cart>("/cart", signal);
}

export function addItem(body: AddCartItemRequest): Promise<Cart> {
  return api.post<Cart>("/cart/items", body);
}

export function updateItem(productId: string, body: UpdateCartItemRequest): Promise<Cart> {
  return api.patch<Cart>(`/cart/items/${encodeURIComponent(productId)}`, body);
}

export function removeItem(productId: string): Promise<Cart> {
  return api.delete<Cart>(`/cart/items/${encodeURIComponent(productId)}`);
}

export function applyPromo(body: ApplyPromoRequest): Promise<Cart> {
  return api.post<Cart>("/cart/promo", body);
}
