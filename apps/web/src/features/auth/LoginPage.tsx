import { useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Button, Card, CardBody, InlineAlert, Input } from "../../components/ui";
import { useAuth } from "./AuthProvider";

const DEMO_EMAIL = "ava.chen@example.com";
const DEMO_PASSWORD = "easyshop";

/**
 * `/login?next=/checkout` sends the shopper back where they came from — the
 * checkout flow bounces here when a guest tries to place an order.
 */
export function LoginPage() {
  const { user, signIn } = useAuth();
  const [searchParams] = useSearchParams();
  const next = searchParams.get("next") ?? "/account";

  const [email, setEmail] = useState(DEMO_EMAIL);
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);

  if (user) return <Navigate to={next} replace />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "We could not sign you in. Check your email and password.",
      );
      setBusy(false);
    }
  }

  return (
    <div id="page-login" className="es-page es-page-login page flex justify-center py-16">
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-2 text-sm text-slate-500">
          Demo accounts use the password <code className="rounded bg-slate-100 px-1">easyshop</code>.
        </p>

        <Card className="mt-6">
          <CardBody>
            <form onSubmit={onSubmit} className="space-y-5">
              {error && (
                <div className="es-error es-error-login" data-error="login">
                  <InlineAlert>{error}</InlineAlert>
                </div>
              )}

              <Input
                id="login-email"
                className="es-login-email"
                label="Email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input
                id="login-password"
                className="es-login-password"
                label="Password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              <Button id="sign-in" className="es-sign-in" type="submit" size="lg" fullWidth loading={busy}>
                Sign in
              </Button>
            </form>
          </CardBody>
        </Card>

        <p className="mt-6 text-center text-sm text-slate-500">
          Just browsing?{" "}
          <Link to="/" className="es-keep-shopping font-medium text-accent-700 hover:underline">
            Keep shopping
          </Link>
        </p>
      </div>
    </div>
  );
}
