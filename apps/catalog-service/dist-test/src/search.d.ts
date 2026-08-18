import type { Product } from "@easyshop/shared";
/**
 * Case-insensitive scan over name + tags + shortDescription (BUILD-PLAN §7).
 * Returns matching products plus a relevance score (name match > tag match >
 * description match; a product can accumulate more than one).
 */
export declare function searchProducts(products: Product[], rawQuery: string): {
    items: Product[];
    scores: Map<string, number>;
};
