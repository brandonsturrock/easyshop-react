import { Link } from "react-router-dom";
import { useCategories } from "../features/catalog";

const HELP_LINKS = ["Shipping & delivery", "Returns", "Order tracking", "Contact us"];
const COMPANY_LINKS = ["About EasyShop", "Careers", "Press", "Sustainability"];

/** Fake links on purpose — this is a demo storefront, nothing here resolves. */
export function Footer() {
  const { categories } = useCategories();

  return (
    <footer className="mt-16 border-t border-slate-200 bg-slate-50">
      <div className="page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2 text-lg font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-600 text-sm font-bold text-white">
              ES
            </span>
            EasyShop
          </div>
          <p className="mt-3 text-sm text-slate-500">
            Everyday goods, delivered fast. A demo storefront — no real orders are placed.
          </p>
        </div>

        <FooterColumn title="Shop">
          {categories.map((category) => (
            <li key={category.id}>
              <Link to={`/c/${category.slug}`} className="hover:text-slate-900">
                {category.name}
              </Link>
            </li>
          ))}
        </FooterColumn>

        <FooterColumn title="Help">
          {HELP_LINKS.map((label) => (
            <li key={label}>
              <span className="cursor-default">{label}</span>
            </li>
          ))}
        </FooterColumn>

        <FooterColumn title="Company">
          {COMPANY_LINKS.map((label) => (
            <li key={label}>
              <span className="cursor-default">{label}</span>
            </li>
          ))}
        </FooterColumn>
      </div>

      <div className="border-t border-slate-200">
        <div className="page flex flex-col gap-2 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} EasyShop. Demo environment.</p>
          <p>Prices in USD. Free shipping over $75.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <ul className="mt-3 space-y-2 text-sm text-slate-600">{children}</ul>
    </div>
  );
}
