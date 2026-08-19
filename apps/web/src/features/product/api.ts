import type { ProductDetailResponse } from "@easyshop/shared";
import { api } from "../../lib/apiClient";

export function fetchProduct(slug: string, signal?: AbortSignal): Promise<ProductDetailResponse> {
  return api.get<ProductDetailResponse>(`/products/${encodeURIComponent(slug)}`, signal);
}
