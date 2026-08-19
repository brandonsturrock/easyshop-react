import type { ReactNode } from "react";
import { AuthProvider } from "../features/auth";
import { CartProvider } from "../features/cart";
import { CategoriesProvider } from "../features/catalog";

/**
 * App-wide context, composed in one place. Features expose their provider
 * through their own index.ts barrel — the shell composes those public
 * surfaces, features never reach into each other (BUILD-PLAN §6).
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <CategoriesProvider>
        <CartProvider>{children}</CartProvider>
      </CategoriesProvider>
    </AuthProvider>
  );
}
