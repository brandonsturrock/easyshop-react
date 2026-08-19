import { Suspense, lazy } from "react";
import { Route, Routes } from "react-router-dom";
import { Layout } from "./Layout";
import { HomePage } from "../features/home";
import { CategoryPage } from "../features/catalog";
import { ProductPage } from "../features/product";
import { SearchPage } from "../features/search";
import { CartPage } from "../features/cart";
import { LoginPage } from "../features/auth";
import { NotFoundPage } from "./NotFoundPage";
import { RouteFallback } from "./RouteFallback";

/**
 * Adding a page = one folder under features/ plus one line here.
 *
 * Only checkout and account are code-split. The first-paint routes (home,
 * category, product, search, cart) ship in the main bundle on purpose —
 * BUILD-PLAN §5.3 point 4 wants that payload chunky and honest.
 */
const CheckoutPage = lazy(() =>
  import("../features/checkout").then((m) => ({ default: m.CheckoutPage })),
);
const OrderConfirmationPage = lazy(() =>
  import("../features/checkout").then((m) => ({ default: m.OrderConfirmationPage })),
);
const AccountPage = lazy(() =>
  import("../features/account").then((m) => ({ default: m.AccountPage })),
);
const OrdersPage = lazy(() =>
  import("../features/account").then((m) => ({ default: m.OrdersPage })),
);

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/c/:categorySlug" element={<CategoryPage />} />
        <Route path="/p/:productSlug" element={<ProductPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/checkout"
          element={
            <Suspense fallback={<RouteFallback />}>
              <CheckoutPage />
            </Suspense>
          }
        />
        <Route
          path="/order/:orderId"
          element={
            <Suspense fallback={<RouteFallback />}>
              <OrderConfirmationPage />
            </Suspense>
          }
        />
        <Route
          path="/account"
          element={
            <Suspense fallback={<RouteFallback />}>
              <AccountPage />
            </Suspense>
          }
        />
        <Route
          path="/account/orders"
          element={
            <Suspense fallback={<RouteFallback />}>
              <OrdersPage />
            </Suspense>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
