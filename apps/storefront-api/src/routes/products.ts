import type { Product, ProductDetailResponse } from "@easyshop/shared";
import type { AppConfig } from "../config.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { callService } from "../lib/downstream.js";

/**
 * Two catalog calls, run in parallel: the product detail and the related
 * products for the same slug. Merged into ProductDetailResponse.
 */
export function getProductHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const slug = encodeURIComponent(req.params.slug);

    const [product, related] = await Promise.all([
      callService<Product>("catalog-service", req, `${config.catalogServiceUrl}/products/${slug}`),
      callService<Product[]>(
        "catalog-service",
        req,
        `${config.catalogServiceUrl}/related/${slug}?limit=4`,
      ),
    ]);

    const body: ProductDetailResponse = { product, related };
    res.json(body);
  });
}
