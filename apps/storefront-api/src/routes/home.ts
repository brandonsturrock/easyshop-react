import type { Category, HomeResponse, Product } from "@easyshop/shared";
import type { AppConfig } from "../config.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { callService } from "../lib/downstream.js";

interface MerchandisingResponse {
  featured: Product[];
  newArrivals: Product[];
  bestSellers: Product[];
}

/**
 * Parallel fan-out over catalog-service: merchandising rails and the
 * category list are fetched concurrently with Promise.all. Deliberate —
 * this is the endpoint meant to show up as concurrent spans in the trace.
 */
export function homeHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const [merchandising, categories] = await Promise.all([
      callService<MerchandisingResponse>(
        "catalog-service",
        req,
        `${config.catalogServiceUrl}/merchandising`,
      ),
      callService<Category[]>("catalog-service", req, `${config.catalogServiceUrl}/categories`),
    ]);

    const body: HomeResponse = {
      featured: merchandising.featured,
      newArrivals: merchandising.newArrivals,
      bestSellers: merchandising.bestSellers,
      categories,
    };

    res.json(body);
  });
}
