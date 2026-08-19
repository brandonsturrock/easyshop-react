import type { Product } from "@easyshop/shared";
import { Link } from "react-router-dom";
import { Badge } from "./Badge";
import { Price } from "./Price";
import { Rating } from "./Rating";

/**
 * The grid tile used by home rails, category pages, search and related
 * products. The image is the full-size 800x800 PNG with explicit width/height:
 * heavy on purpose (LCP), fixed box so CLS stays near zero — BUILD-PLAN §5.3.
 *
 * `priority` marks the tiles above the fold: they load eagerly, everything
 * below stays lazy.
 */
export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  return (
    <Link
      to={`/p/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card transition-shadow hover:shadow-pop"
      data-dtname="Product tile"
      data-dt-product-slug={product.slug}
      data-dt-product-id={product.id}
      data-dt-product-name={product.name}
      data-dt-product-price={(product.price / 100).toFixed(2)}
      data-dt-category={product.categoryId}
      data-dt-in-stock={product.inStock ? "true" : "false"}
    >
      <div className="relative aspect-square overflow-hidden bg-slate-50">
        <img
          src={product.image}
          alt={product.name}
          width={800}
          height={800}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {!product.inStock && (
          <div className="absolute inset-x-0 bottom-0 bg-slate-900/80 py-1.5 text-center text-xs font-medium text-white">
            Out of stock
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="line-clamp-2 text-sm font-medium text-slate-900 group-hover:text-accent-700">
          {product.name}
        </h3>
        <Rating value={product.rating} reviewCount={product.reviewCount} />
        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <Price cents={product.price} compareAtCents={product.compareAtPrice} />
          {product.tags.includes("bestseller") && <Badge tone="accent">Bestseller</Badge>}
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
      data-dt-region="product-grid"
      data-dt-result-count={products.length}
    >
      {products.map((product, index) => (
        <ProductCard key={product.id} product={product} priority={index < 4} />
      ))}
    </div>
  );
}
