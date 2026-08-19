import type { ProductSort } from "@easyshop/shared";
import { useSearchParams } from "react-router-dom";
import {
  EmptyState,
  ErrorState,
  ProductGrid,
  ProductGridSkeleton,
  Select,
} from "../../components/ui";
import { useAsyncData } from "../../lib/hooks";
import { search } from "./api";

const SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: "relevance", label: "Best match" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
];

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const sort = (searchParams.get("sort") as ProductSort | null) ?? "relevance";

  const { data, error, loading, reload } = useAsyncData(
    (signal) => search({ q: query, sort, pageSize: 24 }, signal),
    [query, sort],
  );

  if (!query) {
    return (
      <div id="page-search" className="es-page es-page-search page py-16" data-search-term="">
        <EmptyState
          title="Search EasyShop"
          message="Type a product, a material or a category in the search box above."
          actionLabel="Browse the catalog"
          actionTo="/c/electronics"
        />
      </div>
    );
  }

  return (
    <div
      id="page-search"
      className="es-page es-page-search page py-8"
      data-search-term={query}
      data-sort={sort}
      data-result-count={data?.total}
      data-zero-results={data ? String(data.total === 0) : undefined}
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Results for “{query}”
          </h1>
          <p id="search-result-count" className="es-result-count mt-1 text-sm text-slate-500">
            {data ? `${data.total} matching products` : "Searching…"}
          </p>
        </div>

        <Select
          id="search-sort"
          aria-label="Sort results"
          value={sort}
          onChange={(e) => {
            const next = new URLSearchParams(searchParams);
            next.set("sort", e.target.value);
            setSearchParams(next);
          }}
          className="es-sort w-52"
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </div>

      {error && !loading ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading || !data ? (
        <ProductGridSkeleton count={8} />
      ) : data.results.length === 0 ? (
        <EmptyState
          title={`No results for “${query}”`}
          message="Check the spelling, or try a broader term like “wool”, “desk” or “camping”."
          actionLabel="Back to home"
          actionTo="/"
        />
      ) : (
        <ProductGrid products={data.results} />
      )}
    </div>
  );
}
