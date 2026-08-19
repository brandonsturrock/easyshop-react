import type { ProductSort } from "@easyshop/shared";
import { useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import {
  Breadcrumbs,
  Button,
  EmptyState,
  ErrorState,
  Modal,
  Pagination,
  ProductGrid,
  ProductGridSkeleton,
  Select,
  Skeleton,
} from "../../components/ui";
import { useAsyncData } from "../../lib/hooks";
import { fetchCategory, fetchCategoryProducts } from "./api";
import { FilterPanel } from "./FilterPanel";

const PAGE_SIZE = 12;

const SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: "relevance", label: "Featured" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
  { value: "newest", label: "Newest" },
];

/**
 * Filters and sort live in the URL, so a deep link from the traffic generator
 * (or a shopper's back button) reproduces exactly the same grid.
 */
export function CategoryPage() {
  const { categorySlug = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const query = useMemo(
    () => ({
      sort: (searchParams.get("sort") as ProductSort | null) ?? "relevance",
      page: Number(searchParams.get("page") ?? 1),
      minPrice: numberParam(searchParams.get("minPrice")),
      maxPrice: numberParam(searchParams.get("maxPrice")),
      minRating: numberParam(searchParams.get("minRating")),
      pageSize: PAGE_SIZE,
    }),
    [searchParams],
  );

  const category = useAsyncData(
    (signal) => fetchCategory(categorySlug, signal),
    [categorySlug],
  );

  const products = useAsyncData(
    (signal) => fetchCategoryProducts(categorySlug, query, signal),
    [categorySlug, query],
  );

  function updateParams(changes: Record<string, string | undefined>, resetPage = true) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined) next.delete(key);
      else next.set(key, value);
    }
    if (resetPage) next.delete("page");
    setSearchParams(next);
  }

  const filters = (
    <FilterPanel
      minPrice={query.minPrice}
      maxPrice={query.maxPrice}
      minRating={query.minRating}
      onChange={(changes) => updateParams(changes)}
    />
  );

  return (
    <div
      className="page py-8"
      data-dt-page="category"
      data-dt-category={categorySlug}
      data-dt-category-name={category.data?.name}
      data-dt-sort={query.sort}
      data-dt-page-number={query.page}
      data-dt-result-count={products.data?.total}
    >
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: category.data?.name ?? "Category" },
        ]}
      />

      <header className="mb-8">
        {category.loading && !category.data ? (
          <>
            <Skeleton className="h-9 w-64" />
            <Skeleton className="mt-3 h-4 w-full max-w-2xl" />
          </>
        ) : (
          <>
            <h1 className="text-3xl font-semibold tracking-tight">
              {category.data?.name ?? "Category"}
            </h1>
            {category.data?.description && (
              <p className="mt-3 max-w-3xl text-slate-600">{category.data.description}</p>
            )}
          </>
        )}
      </header>

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">{filters}</aside>

        <section>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <p id="category-result-count" className="text-sm text-slate-500">
              {products.data ? `${products.data.total} products` : "Loading products…"}
            </p>

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                className="lg:hidden"
                onClick={() => setFiltersOpen(true)}
                data-dtname="Category: open filters"
              >
                Filters
              </Button>
              <Select
                aria-label="Sort products"
                data-dtname="Category: sort"
                value={query.sort}
                onChange={(e) => updateParams({ sort: e.target.value })}
                className="w-52"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {products.error && !products.loading ? (
            <ErrorState message={products.error.message} onRetry={products.reload} />
          ) : products.loading || !products.data ? (
            <ProductGridSkeleton count={PAGE_SIZE} />
          ) : products.data.items.length === 0 ? (
            <EmptyState
              title="No products match those filters"
              message="Try widening the price range or lowering the minimum rating."
              actionLabel="Clear filters"
              actionTo={`/c/${categorySlug}`}
            />
          ) : (
            <>
              <ProductGrid products={products.data.items} />
              <Pagination
                page={products.data.page}
                pageSize={products.data.pageSize}
                total={products.data.total}
                onPageChange={(page) => updateParams({ page: String(page) }, false)}
              />
            </>
          )}
        </section>
      </div>

      <Modal open={filtersOpen} title="Filters" onClose={() => setFiltersOpen(false)}>
        {filters}
      </Modal>
    </div>
  );
}

function numberParam(raw: string | null): number | undefined {
  if (raw === null || raw === "") return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}
