import type { Product, Category } from "@easyshop/shared";
import { products } from "./products.js";
import { categories } from "./categories.js";
export { products, categories };
export type { Product, Category };
export declare function getProductBySlug(slug: string): Product | undefined;
export declare function getProductById(id: string): Product | undefined;
export declare function getProductsByCategory(categorySlug: string): Product[];
export declare function getCategoryBySlug(slug: string): Category | undefined;
export declare function getFeatured(): Product[];
export declare function getNewArrivals(): Product[];
export declare function getBestSellers(): Product[];
export declare function getRelated(slug: string, limit?: number): Product[];
/**
 * Asserts a set of invariants about the catalog data. Throws on the first
 * violation with a descriptive message. Pure aside from reading the
 * `images/` directory listing to confirm every product image exists.
 */
export declare function validateCatalog(): void;
