import { useEffect, useState, type FormEvent } from "react";
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../features/auth";
import { useCart } from "../features/cart";
import { useCategories } from "../features/catalog";

export function Header() {
  const { itemCount } = useCart();
  const { user } = useAuth();
  const { categories } = useCategories();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setMenuOpen(false), [location.pathname, location.search]);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="page flex h-16 items-center gap-4">
        <button
          type="button"
          className="-ml-2 rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Toggle menu"
          data-dtname="Header: menu toggle"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true">
            <path fill="currentColor" d="M3 5h14v2H3V5zm0 4h14v2H3V9zm0 4h14v2H3v-2z" />
          </svg>
        </button>

        <Link
          to="/"
          className="flex items-center gap-2 text-lg font-semibold tracking-tight"
          data-dtname="Header: logo"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-600 text-sm font-bold text-white">
            ES
          </span>
          <span className="hidden sm:inline">EasyShop</span>
        </Link>

        <nav className="hidden flex-1 items-center gap-1 lg:flex">
          {categories.map((category) => (
            <NavLink
              key={category.id}
              to={`/c/${category.slug}`}
              data-dtname="Header: category"
              data-dt-category={category.slug}
              className={({ isActive }) =>
                `rounded-md px-3 py-2 text-sm ${
                  isActive ? "bg-slate-100 font-medium text-slate-900" : "text-slate-600 hover:text-slate-900"
                }`
              }
            >
              {category.name}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex flex-1 items-center justify-end gap-2 lg:flex-none">
          <SearchBox />

          <Link
            to={user ? "/account" : "/login"}
            className="hidden rounded-md px-3 py-2 text-sm text-slate-600 hover:text-slate-900 sm:block"
            data-dtname={user ? "Header: account" : "Header: sign in"}
            data-dt-signed-in={user ? "true" : "false"}
          >
            {user ? user.firstName : "Sign in"}
          </Link>

          <Link
            to="/cart"
            className="relative rounded-md p-2 text-slate-700 hover:bg-slate-100"
            aria-label={`Cart, ${itemCount} items`}
            data-dtname="Header: cart"
            data-dt-cart-count={itemCount}
          >
            <svg viewBox="0 0 20 20" className="h-6 w-6" aria-hidden="true">
              <path
                fill="currentColor"
                d="M3 3h2.2l.6 2.4H17a1 1 0 0 1 .97 1.24l-1.5 6A1 1 0 0 1 15.5 13.6H7.2a1 1 0 0 1-.97-.76L4.06 4H3V3zm4.6 12.4a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8zm7.4 0a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8z"
              />
            </svg>
            {itemCount > 0 && (
              <span
                id="cart-item-count"
                className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-600 px-1 text-[11px] font-semibold text-white"
              >
                {itemCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {menuOpen && (
        <nav className="border-t border-slate-200 bg-white lg:hidden">
          <div className="page grid grid-cols-2 gap-1 py-3">
            {categories.map((category) => (
              <Link
                key={category.id}
                to={`/c/${category.slug}`}
                className="rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                data-dtname="Header: category (mobile menu)"
                data-dt-category={category.slug}
              >
                {category.name}
              </Link>
            ))}
            <Link
              to={user ? "/account" : "/login"}
              className="rounded-md px-3 py-2 text-sm font-medium text-accent-700 hover:bg-slate-50"
              data-dtname={user ? "Header: account (mobile menu)" : "Header: sign in (mobile menu)"}
            >
              {user ? "My account" : "Sign in"}
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}

function SearchBox() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [term, setTerm] = useState(searchParams.get("q") ?? "");
  const location = useLocation();

  // Keep the box in sync when the shopper lands on /search from elsewhere.
  useEffect(() => {
    if (location.pathname !== "/search") return;
    setTerm(searchParams.get("q") ?? "");
  }, [location.pathname, searchParams]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const q = term.trim();
    if (!q) return;
    navigate(`/search?q=${encodeURIComponent(q)}`);
  }

  return (
    <form
      onSubmit={onSubmit}
      role="search"
      className="min-w-0 flex-1 sm:max-w-xs"
      data-dtname="Header: search"
    >
      <label htmlFor="site-search" className="sr-only">
        Search products
      </label>
      <div className="relative">
        <svg
          viewBox="0 0 20 20"
          className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
          aria-hidden="true"
        >
          <path
            fill="currentColor"
            d="M8.5 3a5.5 5.5 0 1 1-3.9 9.4 5.5 5.5 0 0 1 3.9-9.4zm0 1.6a3.9 3.9 0 1 0 0 7.8 3.9 3.9 0 0 0 0-7.8zm5.2 7.3 3.4 3.4-1.2 1.2-3.4-3.4 1.2-1.2z"
          />
        </svg>
        <input
          id="site-search"
          data-dtname="Header: search input"
          type="search"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Search EasyShop"
          className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:border-accent-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-accent-500"
        />
      </div>
    </form>
  );
}
