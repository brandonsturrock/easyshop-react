import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Badge,
  Breadcrumbs,
  Button,
  ErrorState,
  InlineAlert,
  Price,
  ProductCard,
  QuantityStepper,
  Rating,
  SectionHeading,
  Skeleton,
  SkeletonText,
} from "../../components/ui";
import { useAsyncData } from "../../lib/hooks";
import { useCart } from "../cart";
import { useCategories } from "../catalog";
import { fetchProduct } from "./api";

/**
 * Product detail. The 800x800 PNG is the LCP element on this route, so it is
 * eager, high priority and dimensioned (BUILD-PLAN §5.3 point 1).
 */
export function ProductPage() {
  const { productSlug = "" } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { categories } = useCategories();

  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | undefined>(undefined);
  const [added, setAdded] = useState(false);

  const { data, error, loading, reload } = useAsyncData(
    (signal) => fetchProduct(productSlug, signal),
    [productSlug],
  );

  const product = data?.product;
  const category = categories.find((c) => c.id === product?.categoryId);

  async function onAddToCart(goToCart: boolean) {
    if (!product) return;
    setAdding(true);
    setAddError(undefined);
    try {
      await addItem(product.id, quantity);
      setAdded(true);
      if (goToCart) navigate("/cart");
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "Could not add this item to your cart.");
    } finally {
      setAdding(false);
    }
  }

  if (error && !loading) {
    return (
      <div className="page py-16">
        <ErrorState
          title={error.message.includes("404") ? "Product not found" : "Something went wrong"}
          message={error.message}
          onRetry={reload}
        />
      </div>
    );
  }

  return (
    <div
      className="page py-8"
      data-dt-page="product"
      data-dt-product-slug={productSlug}
      data-dt-product-id={product?.id}
      data-dt-product-name={product?.name}
      data-dt-product-price={product ? (product.price / 100).toFixed(2) : undefined}
      data-dt-category={category?.slug}
      data-dt-in-stock={product ? String(product.inStock) : undefined}
    >
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          ...(category ? [{ label: category.name, to: `/c/${category.slug}` }] : []),
          { label: product?.name ?? "Product" },
        ]}
      />

      <div className="grid gap-10 lg:grid-cols-2">
        <div className="self-start overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {loading || !product ? (
            <Skeleton className="aspect-square w-full rounded-none" />
          ) : (
            <img
              src={product.image}
              alt={product.name}
              width={800}
              height={800}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="aspect-square w-full object-cover"
            />
          )}
        </div>

        <div>
          {loading || !product ? (
            <div className="space-y-4">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-9 w-32" />
              <SkeletonText lines={4} />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {product.tags.slice(0, 3).map((tag) => (
                  <Badge key={tag}>{tag.replace(/-/g, " ")}</Badge>
                ))}
              </div>

              <h1 className="mt-3 text-3xl font-semibold tracking-tight">{product.name}</h1>

              <div className="mt-3">
                <Rating value={product.rating} reviewCount={product.reviewCount} size="md" />
              </div>

              <div className="mt-5">
                <Price cents={product.price} compareAtCents={product.compareAtPrice} size="lg" />
                <p className="mt-1 text-sm text-slate-500">
                  {product.inStock ? "In stock — ships in 1–2 business days" : "Currently unavailable"}
                </p>
              </div>

              <p className="mt-6 text-slate-600">{product.shortDescription}</p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <QuantityStepper value={quantity} onChange={setQuantity} disabled={!product.inStock} />
                <Button
                  size="lg"
                  loading={adding}
                  disabled={!product.inStock}
                  onClick={() => void onAddToCart(false)}
                  data-dtname="Product: add to cart"
                  data-dt-product-slug={product.slug}
                  data-dt-quantity={quantity}
                >
                  Add to cart
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  disabled={!product.inStock || adding}
                  onClick={() => void onAddToCart(true)}
                  data-dtname="Product: buy now"
                  data-dt-product-slug={product.slug}
                  data-dt-quantity={quantity}
                >
                  Buy now
                </Button>
              </div>

              {addError && (
                <div className="mt-4" data-dt-error="add-to-cart">
                  <InlineAlert>{addError}</InlineAlert>
                </div>
              )}
              {added && !addError && (
                <div className="mt-4" data-dt-event="added-to-cart">
                  <InlineAlert tone="success">
                    Added to your cart. <Link to="/cart" className="underline">View cart</Link>
                  </InlineAlert>
                </div>
              )}

              <div className="mt-10">
                <h2 className="text-lg font-semibold">Description</h2>
                <p className="mt-3 whitespace-pre-line text-slate-600">{product.description}</p>
              </div>

              <div className="mt-10">
                <h2 className="text-lg font-semibold">Specifications</h2>
                <dl className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
                  {Object.entries(product.specs).map(([key, value]) => (
                    <div key={key} className="grid grid-cols-3 gap-4 py-3 text-sm">
                      <dt className="font-medium text-slate-500">{key}</dt>
                      <dd className="col-span-2 text-slate-800">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </>
          )}
        </div>
      </div>

      {data && data.related.length > 0 && (
        <section className="mt-16" data-dt-region="related-products">
          <SectionHeading title="You might also like" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {data.related.map((related) => (
              <ProductCard key={related.id} product={related} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
