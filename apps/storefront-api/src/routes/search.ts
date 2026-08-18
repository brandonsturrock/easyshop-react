import type { SearchResponse } from "@easyshop/shared";
import type { AppConfig } from "../config.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { callService } from "../lib/downstream.js";
import { forwardQuery } from "../lib/query.js";

const SEARCH_QUERY_KEYS = ["q", "sort", "page", "pageSize"] as const;

export function searchHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const qs = forwardQuery(req.query, SEARCH_QUERY_KEYS);
    const result = await callService<SearchResponse>(
      "catalog-service",
      req,
      `${config.catalogServiceUrl}/search${qs}`,
    );
    res.json(result);
  });
}
