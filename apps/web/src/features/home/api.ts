import type { HomeResponse } from "@easyshop/shared";
import { api } from "../../lib/apiClient";

export function fetchHome(signal?: AbortSignal): Promise<HomeResponse> {
  return api.get<HomeResponse>("/home", signal);
}
