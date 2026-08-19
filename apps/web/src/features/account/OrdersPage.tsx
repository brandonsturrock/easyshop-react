import { Link, Navigate } from "react-router-dom";
import {
  Badge,
  Breadcrumbs,
  EmptyState,
  ErrorState,
  Skeleton,
} from "../../components/ui";
import { formatCount, formatDate, formatPrice } from "../../lib/format";
import { useAsyncData } from "../../lib/hooks";
import { useAuth } from "../auth";
import { fetchOrders } from "./api";

export function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const { data, error, loading, reload } = useAsyncData((signal) => fetchOrders(signal), []);

  if (!authLoading && !user) return <Navigate to="/login?next=/account/orders" replace />;

  return (
    <div className="page py-10" data-dt-page="order-history" data-dt-order-count={data?.length}>
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Account", to: "/account" },
          { label: "Orders" },
        ]}
      />
      <h1 className="text-2xl font-semibold tracking-tight">Order history</h1>
      <p className="mt-1 text-sm text-slate-500">
        Orders are session-scoped and live in memory — a stack restart clears them.
      </p>

      <div className="mt-8">
        {error && !loading ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : !data || data.length === 0 ? (
          <EmptyState
            title="No orders yet"
            message="Place an order and it will appear here for the rest of this session."
            actionLabel="Start shopping"
            actionTo="/"
          />
        ) : (
          <ul className="divide-y divide-slate-200 border-y border-slate-200">
            {data.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-5">
                <div>
                  <Link
                    to={`/order/${order.id}`}
                    className="font-mono text-sm font-medium hover:underline"
                    data-dtname="Order history: open order"
                    data-dt-order-id={order.id}
                  >
                    {order.id}
                  </Link>
                  <p className="mt-1 text-sm text-slate-500">
                    {formatDate(order.placedAt)} · {formatCount(order.itemCount, "item")}
                  </p>
                </div>
                <Badge tone="success">{order.status}</Badge>
                <span className="ml-auto text-sm font-semibold">{formatPrice(order.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
