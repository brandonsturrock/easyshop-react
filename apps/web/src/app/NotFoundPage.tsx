import { ButtonLink } from "../components/ui";
import { useCategories } from "../features/catalog";
import { Link } from "react-router-dom";

export function NotFoundPage() {
  const { categories } = useCategories();

  return (
    <div className="page flex flex-col items-center py-24 text-center" data-dt-page="not-found">
      <p className="text-sm font-semibold uppercase tracking-wide text-accent-600">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
        We could not find that page
      </h1>
      <p className="mt-3 max-w-md text-slate-500">
        The link may be broken, or the product may no longer be available.
      </p>
      <ButtonLink to="/" size="lg" className="mt-8" data-dtname="404: back to home">
        Back to home
      </ButtonLink>

      {categories.length > 0 && (
        <div className="mt-10 flex flex-wrap justify-center gap-2">
          {categories.map((category) => (
            <Link
              key={category.id}
              to={`/c/${category.slug}`}
              className="rounded-full border border-slate-300 px-4 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
              data-dtname="404: category"
              data-dt-category={category.slug}
            >
              {category.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
