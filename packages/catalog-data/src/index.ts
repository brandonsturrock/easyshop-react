import { readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Product, Category } from "@easyshop/shared";
import { products } from "./products.js";
import { categories } from "./categories.js";

export { products, categories };
export type { Product, Category };

// ── Curated merchandising lists ─────────────────────────────────────────
// Deterministic, hand-picked to keep home page rails visually distinct.
// "Best sellers" is computed (highest reviewCount) and was cross-checked
// against these two to avoid overlap; "featured"/"new arrivals" were then
// chosen to avoid the bestseller set as well as each other.

const FEATURED_SLUGS = [
  "noise-cancelling-earbuds",
  "aluminum-laptop-stand",
  "cotton-crew-t-shirt",
  "packable-rain-jacket",
  "glass-food-storage-set",
  "knitted-throw-blanket",
  "non-slip-yoga-mat",
  "roads-less-traveled",
] as const;

const NEW_ARRIVAL_SLUGS = [
  "smart-home-hub",
  "running-leggings",
  "merino-wool-socks-3-pack",
  "electric-kettle",
  "cycling-helmet",
  "4-person-camping-tent",
  "beyond-the-event-horizon",
  "the-family-table",
] as const;

// ── Lookups ──────────────────────────────────────────────────────────────

export function getProductBySlug(slug: string): Product | undefined {
  return products.find((p) => p.slug === slug);
}

export function getProductById(id: string): Product | undefined {
  return products.find((p) => p.id === id);
}

export function getProductsByCategory(categorySlug: string): Product[] {
  return products.filter((p) => p.categoryId === categorySlug);
}

export function getCategoryBySlug(slug: string): Category | undefined {
  return categories.find((c) => c.slug === slug);
}

export function getFeatured(): Product[] {
  return FEATURED_SLUGS.map((slug) => getProductBySlug(slug)).filter(
    (p): p is Product => p !== undefined,
  );
}

export function getNewArrivals(): Product[] {
  return NEW_ARRIVAL_SLUGS.map((slug) => getProductBySlug(slug)).filter(
    (p): p is Product => p !== undefined,
  );
}

export function getBestSellers(): Product[] {
  return [...products]
    .sort((a, b) => b.reviewCount - a.reviewCount)
    .slice(0, 8);
}

export function getRelated(slug: string, limit = 4): Product[] {
  const source = getProductBySlug(slug);
  if (!source) return [];

  const sourceTags = new Set(source.tags);

  return products
    .filter((p) => p.slug !== slug && p.categoryId === source.categoryId)
    .map((p) => ({
      product: p,
      overlap: p.tags.reduce((count, tag) => count + (sourceTags.has(tag) ? 1 : 0), 0),
    }))
    .sort((a, b) => {
      if (b.overlap !== a.overlap) return b.overlap - a.overlap;
      // Deterministic tiebreak: catalog order (by id).
      return a.product.id.localeCompare(b.product.id);
    })
    .slice(0, limit)
    .map((entry) => entry.product);
}

// ── Validation ───────────────────────────────────────────────────────────

const CATEGORY_SLUGS = ["electronics", "apparel", "home-kitchen", "sports-outdoors", "books"];

function imagesDir(): string {
  // Walk up from this file looking for the package's images/ directory.
  // Handles both the normal build (dist/index.js -> ../images) and
  // deeper/shallower compiled test layouts (e.g. dist-test/src/index.js).
  let dir = __dirname;
  for (let i = 0; i < 6; i++) {
    const candidate = join(dir, "images");
    if (existsSync(candidate)) return candidate;
    const parent = join(dir, "..");
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error(`Could not locate images/ directory starting from ${__dirname}`);
}

/**
 * Asserts a set of invariants about the catalog data. Throws on the first
 * violation with a descriptive message. Pure aside from reading the
 * `images/` directory listing to confirm every product image exists.
 */
export function validateCatalog(): void {
  // 50 products total.
  if (products.length !== 50) {
    throw new Error(`Expected 50 products, got ${products.length}`);
  }

  // 10 per category.
  for (const slug of CATEGORY_SLUGS) {
    const count = products.filter((p) => p.categoryId === slug).length;
    if (count !== 10) {
      throw new Error(`Expected 10 products in category "${slug}", got ${count}`);
    }
  }

  // 5 categories, matching the fixed slug list.
  if (categories.length !== 5) {
    throw new Error(`Expected 5 categories, got ${categories.length}`);
  }
  for (const slug of CATEGORY_SLUGS) {
    if (!categories.some((c) => c.slug === slug)) {
      throw new Error(`Missing category with slug "${slug}"`);
    }
  }

  // All slugs unique.
  const slugs = new Set<string>();
  for (const p of products) {
    if (slugs.has(p.slug)) {
      throw new Error(`Duplicate product slug: "${p.slug}"`);
    }
    slugs.add(p.slug);
  }

  // All ids unique.
  const ids = new Set<string>();
  for (const p of products) {
    if (ids.has(p.id)) {
      throw new Error(`Duplicate product id: "${p.id}"`);
    }
    ids.add(p.id);
  }

  // Every image path corresponds to a real file in images/.
  let files: string[];
  try {
    files = readdirSync(imagesDir());
  } catch (err) {
    throw new Error(`Could not read images directory: ${(err as Error).message}`);
  }
  const fileSet = new Set(files);
  for (const p of products) {
    const expectedBasename = `${p.slug}.png`;
    if (p.image !== `/images/products/${p.slug}.png`) {
      throw new Error(`Product "${p.slug}" has unexpected image path "${p.image}"`);
    }
    if (!fileSet.has(expectedBasename)) {
      throw new Error(`Missing image file for product "${p.slug}": expected "${expectedBasename}"`);
    }
  }

  // Exactly 3 out-of-stock products.
  const outOfStock = products.filter((p) => !p.inStock);
  if (outOfStock.length !== 3) {
    throw new Error(`Expected exactly 3 out-of-stock products, got ${outOfStock.length}`);
  }

  // Every categoryId resolves to a real category.
  for (const p of products) {
    if (!categories.some((c) => c.id === p.categoryId)) {
      throw new Error(`Product "${p.slug}" has unresolvable categoryId "${p.categoryId}"`);
    }
  }
}
