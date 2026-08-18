import { test } from "node:test";
import assert from "node:assert/strict";
import {
  products,
  categories,
  validateCatalog,
  getProductBySlug,
  getProductById,
  getProductsByCategory,
  getCategoryBySlug,
  getFeatured,
  getNewArrivals,
  getBestSellers,
  getRelated,
} from "../src/index.js";

test("validateCatalog passes on the shipped data", () => {
  assert.doesNotThrow(() => validateCatalog());
});

test("catalog has 50 products, 10 per category, 5 categories", () => {
  assert.equal(products.length, 50);
  assert.equal(categories.length, 5);
  for (const c of categories) {
    assert.equal(
      products.filter((p) => p.categoryId === c.id).length,
      10,
      `category ${c.id} should have 10 products`,
    );
  }
});

test("exactly 3 products are out of stock, across different categories", () => {
  const outOfStock = products.filter((p) => !p.inStock);
  assert.equal(outOfStock.length, 3);
  const categorySet = new Set(outOfStock.map((p) => p.categoryId));
  assert.ok(categorySet.size >= 2, "out-of-stock products should span multiple categories");
});

test("getProductBySlug / getProductById resolve", () => {
  const bySlug = getProductBySlug("wireless-headphones");
  assert.ok(bySlug);
  assert.equal(bySlug?.id, "ele-001");

  const byId = getProductById("bok-001");
  assert.ok(byId);
  assert.equal(byId?.slug, "the-shattered-crown");

  assert.equal(getProductBySlug("does-not-exist"), undefined);
});

test("getProductsByCategory returns 10 items for each category", () => {
  for (const c of categories) {
    assert.equal(getProductsByCategory(c.slug).length, 10);
  }
});

test("getCategoryBySlug resolves", () => {
  assert.equal(getCategoryBySlug("electronics")?.name, "Electronics");
  assert.equal(getCategoryBySlug("nope"), undefined);
});

test("merchandising lists are 8 items and mostly non-overlapping", () => {
  const featured = getFeatured();
  const newArrivals = getNewArrivals();
  const bestSellers = getBestSellers();

  assert.equal(featured.length, 8);
  assert.equal(newArrivals.length, 8);
  assert.equal(bestSellers.length, 8);

  const featuredSlugs = new Set(featured.map((p) => p.slug));
  const newSlugs = new Set(newArrivals.map((p) => p.slug));
  const bestSlugs = new Set(bestSellers.map((p) => p.slug));

  const overlapFeaturedNew = [...featuredSlugs].filter((s) => newSlugs.has(s));
  const overlapFeaturedBest = [...featuredSlugs].filter((s) => bestSlugs.has(s));
  const overlapNewBest = [...newSlugs].filter((s) => bestSlugs.has(s));

  assert.equal(overlapFeaturedNew.length, 0);
  assert.equal(overlapFeaturedBest.length, 0);
  assert.equal(overlapNewBest.length, 0);
});

test("getBestSellers is sorted by reviewCount descending", () => {
  const bestSellers = getBestSellers();
  for (let i = 1; i < bestSellers.length; i++) {
    assert.ok(bestSellers[i - 1].reviewCount >= bestSellers[i].reviewCount);
  }
});

test("getRelated returns same-category products, excluding itself", () => {
  const related = getRelated("wool-blend-sweater", 4);
  assert.ok(related.length > 0);
  assert.ok(related.length <= 4);
  for (const p of related) {
    assert.equal(p.categoryId, "apparel");
    assert.notEqual(p.slug, "wool-blend-sweater");
  }
});

test("search for 'wool' matches multiple products (name/tags/shortDescription scan)", () => {
  const q = "wool";
  const matches = products.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.tags.some((t) => t.includes(q)) ||
      p.shortDescription.toLowerCase().includes(q),
  );
  assert.ok(matches.length >= 2, `expected multiple wool matches, got ${matches.length}`);
});

test("every product image path matches its slug", () => {
  for (const p of products) {
    assert.equal(p.image, `/images/products/${p.slug}.png`);
  }
});
