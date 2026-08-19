import type { Category, Product } from "@easyshop/shared";
import { Link } from "react-router-dom";
import {
  ButtonLink,
  ErrorState,
  ProductCard,
  ProductRailSkeleton,
  SectionHeading,
  Skeleton,
} from "../../components/ui";
import { useAsyncData } from "../../lib/hooks";
import { fetchHome } from "./api";

/**
 * The landing page: one /api/home call fans out across catalog-service, and
 * the hero PNG is the LCP element. Skeleton first, data second — the XHR sits
 * inside the LCP window on a hard navigation (BUILD-PLAN §5.3 point 2).
 */
export function HomePage() {
  const { data, error, loading, reload } = useAsyncData((signal) => fetchHome(signal), []);

  return (
    <div id="page-home" className="es-page es-page-home pb-4">
      <Hero />

      <div className="page mt-14 space-y-16">
        {error && !loading ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : (
          <>
            <section className="es-rail es-rail-featured">
              <SectionHeading
                title="Featured this week"
                subtitle="Hand-picked by the EasyShop buying team."
              />
              <Rail products={data?.featured} loading={loading} priority />
            </section>

            <section className="es-category-tiles">
              <SectionHeading title="Shop by category" />
              <CategoryTiles categories={data?.categories} loading={loading} />
            </section>

            <section className="es-rail es-rail-new-arrivals">
              <SectionHeading title="New arrivals" subtitle="Just landed in the warehouse." />
              <Rail products={data?.newArrivals} loading={loading} />
            </section>

            <section className="es-rail es-rail-best-sellers">
              <SectionHeading title="Best sellers" subtitle="What everyone else is buying." />
              <Rail products={data?.bestSellers} loading={loading} />
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section className="es-hero border-b border-slate-200 bg-slate-50">
      <div className="page grid items-center gap-8 py-12 lg:grid-cols-2 lg:py-16">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-accent-600">
            Free shipping over $75
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
            Everyday goods, delivered fast.
          </h1>
          <p className="mt-4 max-w-lg text-lg text-slate-600">
            Fifty things worth owning — audio, apparel, kitchen, outdoors and books — picked so you
            do not have to read forty reviews first.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink to="/c/electronics" size="lg" className="es-hero-cta" data-category="electronics">
              Shop electronics
            </ButtonLink>
            <ButtonLink
              to="/c/home-kitchen"
              size="lg"
              variant="secondary"
              className="es-hero-cta"
              data-category="home-kitchen"
            >
              Home &amp; kitchen
            </ButtonLink>
          </div>
        </div>

        {/*
          Full-size PNG, explicit dimensions, eager + high priority: this is
          the home page LCP element and it is heavy on purpose.
        */}
        <div className="overflow-hidden rounded-2xl bg-white shadow-card">
          <img
            src="/images/products/wireless-headphones.png"
            alt="Wireless over-ear headphones"
            width={800}
            height={800}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="h-full w-full object-cover"
          />
        </div>
      </div>
    </section>
  );
}

function Rail({
  products,
  loading,
  priority = false,
}: {
  products?: Product[];
  loading: boolean;
  priority?: boolean;
}) {
  if (loading || !products) return <ProductRailSkeleton count={4} />;

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {products.slice(0, 8).map((product, index) => (
        <ProductCard key={product.id} product={product} priority={priority && index < 4} />
      ))}
    </div>
  );
}

function CategoryTiles({ categories, loading }: { categories?: Category[]; loading: boolean }) {
  if (loading || !categories) {
    return (
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-40 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
      {categories.map((category) => (
        <Link
          key={category.id}
          to={`/c/${category.slug}`}
          className="es-category-tile group relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card"
          data-category={category.slug}
        >
          <img
            src={category.heroImage}
            alt=""
            width={800}
            height={800}
            loading="lazy"
            decoding="async"
            className="h-40 w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/80 to-transparent p-3">
            <span className="text-sm font-medium text-white">{category.name}</span>
            <span className="block text-xs text-slate-200">{category.productCount} products</span>
          </div>
        </Link>
      ))}
    </div>
  );
}
