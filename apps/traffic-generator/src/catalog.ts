/**
 * What the shoppers know about the store: which deep links exist, which words
 * people search for, and which demo accounts sign in.
 *
 * Slugs come straight from @easyshop/catalog-data, so the generator can never
 * drift from the catalog the services serve.
 */

import { categories, products } from "@easyshop/catalog-data";
import { pickOne } from "./human.js";

export const categorySlugs: string[] = categories.map((category) => category.slug);
export const productSlugs: string[] = products.filter((p) => p.inStock).map((p) => p.slug);

/** The three products the SPA hero and rails link to are the popular deep links. */
const POPULAR_PRODUCT_SLUGS = [
  "wireless-headphones",
  "noise-cancelling-earbuds",
  "smart-home-hub",
  "cotton-crew-t-shirt",
  "non-slip-yoga-mat",
];

/**
 * Search terms a real shopper would type. Mostly hits, deliberately a few
 * near-misses ("gift", "sale") so the search endpoint also returns empty
 * result sets.
 */
export const SEARCH_TERMS: string[] = [
  "wool",
  "headphones",
  "yoga",
  "kettle",
  "tent",
  "cotton",
  "jacket",
  "coffee",
  "laptop stand",
  "running",
  "blanket",
  "camping",
  "novel",
  "socks",
  "storage",
  "gift",
  "sale",
];

export const DEMO_EMAILS: string[] = [
  "ava.chen@example.com",
  "marcus.webb@example.com",
  "priya.patel@example.com",
  "liam.oconnor@example.com",
  "sofia.torres@example.com",
  "noah.kim@example.com",
];

export function randomCategorySlug(): string {
  return pickOne(categorySlugs);
}

export function randomProductSlug(): string {
  // Weighted toward the merchandised products, the way real traffic is.
  return Math.random() < 0.4 ? pickOne(POPULAR_PRODUCT_SLUGS) : pickOne(productSlugs);
}

export function randomSearchTerm(): string {
  return pickOne(SEARCH_TERMS);
}

export function randomEmail(): string {
  return pickOne(DEMO_EMAILS);
}

/**
 * Entry deep links. Every session starts with a hard navigation, and only some
 * of them start at "/" — bookmarks, ads and search engines drop people
 * straight onto product and category pages.
 */
export function randomEntryPath(): string {
  const roll = Math.random();
  if (roll < 0.4) return "/";
  if (roll < 0.7) return `/c/${randomCategorySlug()}`;
  if (roll < 0.95) return `/p/${randomProductSlug()}`;
  return `/search?q=${encodeURIComponent(randomSearchTerm())}`;
}
