import type { ProductSort, SearchResponse } from "@easyshop/shared";
import { api, queryString } from "../../lib/apiClient";

export function search(
  params: { q: string; sort?: ProductSort; page?: number; pageSize?: number },
  signal?: AbortSignal,
): Promise<SearchResponse> {
  return api.get<SearchResponse>(`/search${queryString({ ...params })}`, signal);
}
