import type { Category, ProductListResult } from "@easyshop/shared";
import type { AppConfig } from "../config.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { callService } from "../lib/downstream.js";
import { forwardQuery } from "../lib/query.js";

export function listCategoriesHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const categories = await callService<Category[]>(
      "catalog-service",
      req,
      `${config.catalogServiceUrl}/categories`,
    );
    res.json(categories);
  });
}

export function getCategoryHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const slug = encodeURIComponent(req.params.slug);
    const category = await callService<Category>(
      "catalog-service",
      req,
      `${config.catalogServiceUrl}/categories/${slug}`,
    );
    res.json(category);
  });
}

const LIST_QUERY_KEYS = ["sort", "page", "pageSize", "minPrice", "maxPrice", "minRating"] as const;

export function listCategoryProductsHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const slug = encodeURIComponent(req.params.slug);
    const qs = forwardQuery(req.query, LIST_QUERY_KEYS);
    const result = await callService<ProductListResult>(
      "catalog-service",
      req,
      `${config.catalogServiceUrl}/categories/${slug}/products${qs}`,
    );
    res.json(result);
  });
}
