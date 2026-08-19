import type { Category, ProductListQuery, ProductListResult } from "@easyshop/shared";
import { api, queryString } from "../../lib/apiClient";

export function fetchCategories(signal?: AbortSignal): Promise<Category[]> {
  return api.get<Category[]>("/categories", signal);
}

export function fetchCategory(slug: string, signal?: AbortSignal): Promise<Category> {
  return api.get<Category>(`/categories/${encodeURIComponent(slug)}`, signal);
}

export function fetchCategoryProducts(
  slug: string,
  query: ProductListQuery,
  signal?: AbortSignal,
): Promise<ProductListResult> {
  const qs = queryString({
    sort: query.sort,
    page: query.page,
    pageSize: query.pageSize,
    minPrice: query.minPrice,
    maxPrice: query.maxPrice,
    minRating: query.minRating,
  });
  return api.get<ProductListResult>(`/categories/${encodeURIComponent(slug)}/products${qs}`, signal);
}
