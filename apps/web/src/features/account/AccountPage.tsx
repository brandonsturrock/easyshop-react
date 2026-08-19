import { Link, Navigate } from "react-router-dom";
import { Badge, Button, ButtonLink, Card, CardBody, Skeleton } from "../../components/ui";
import { formatDate, formatPrice } from "../../lib/format";
import { useAsyncData } from "../../lib/hooks";
import { useAuth } from "../auth";
import { fetchOrders } from "./api";

export function AccountPage() {
  const { user, loading, signOut } = useAuth();
  const orders = useAsyncData((signal) => fetchOrders(signal), []);

  if (loading) {
    return (
      <div className="page py-10">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-6 h-40 w-full" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login?next=/account" replace />;

  const recent = (orders.data ?? []).slice(0, 3);

  return (
    <div
      className="page py-10"
      data-dt-page="account"
      data-dt-user-email={user.email}
      data-dt-order-count={orders.data?.length ?? 0}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Hello, {user.firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{user.email}</p>
        </div>
        <Button variant="secondary" onClick={() => void signOut()} data-dtname="Account: sign out">
          Sign out
        </Button>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardBody>
            <h2 className="text-sm font-medium text-slate-500">Orders</h2>
            <p className="mt-2 text-3xl font-semibold">{orders.data?.length ?? 0}</p>
            <Link
              to="/account/orders"
              className="mt-3 inline-block text-sm text-accent-700 hover:underline"
              data-dtname="Account: view order history"
            >
              View order history
            </Link>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <h2 className="text-sm font-medium text-slate-500">Default address</h2>
            <address className="mt-2 not-italic text-sm text-slate-800">
              418 Larkspur Lane
              <br />
              Portland, OR 97204
              <br />
              United States
            </address>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <h2 className="text-sm font-medium text-slate-500">Session</h2>
            <p className="mt-2 text-sm text-slate-600">
              Orders and cart are stored in memory for this browser session only. Restarting the
              stack clears them.
            </p>
          </CardBody>
        </Card>
      </div>

      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent orders</h2>
          <ButtonLink to="/account/orders" variant="secondary" size="sm" data-dtname="Account: see all orders">
            See all
          </ButtonLink>
        </div>

        {orders.loading ? (
          <Skeleton className="h-32 w-full" />
        ) : recent.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 px-6 py-10 text-center text-sm text-slate-500">
            No orders yet — anything you buy in this session shows up here.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 border-y border-slate-200">
            {recent.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center gap-3 py-4">
                <Link
                  to={`/order/${order.id}`}
                  className="font-mono text-sm font-medium hover:underline"
                  data-dtname="Account: open order"
                  data-dt-order-id={order.id}
                >
                  {order.id}
                </Link>
                <Badge tone="success">{order.status}</Badge>
                <span className="text-sm text-slate-500">{formatDate(order.placedAt)}</span>
                <span className="ml-auto text-sm font-semibold">{formatPrice(order.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
