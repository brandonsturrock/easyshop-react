import type { ProductListResult, SearchResponse } from "@easyshop/shared";
import type { AppConfig } from "../config.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { callService } from "../lib/downstream.js";
import { forwardQuery } from "../lib/query.js";

const SEARCH_QUERY_KEYS = ["q", "sort", "page", "pageSize"] as const;

/**
 * catalog-service answers /search with a paged ProductListResult; the browser
 * contract is SearchResponse ({ results, total, query } — shared/types.ts).
 * The BFF is where that translation belongs.
 */
export function searchHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const qs = forwardQuery(req.query, SEARCH_QUERY_KEYS);
    const result = await callService<ProductListResult>(
      "catalog-service",
      req,
      `${config.catalogServiceUrl}/search${qs}`,
    );

    const body: SearchResponse = {
      results: result.items,
      total: result.total,
      query: typeof req.query.q === "string" ? req.query.q : "",
    };
    res.json(body);
  });
}
