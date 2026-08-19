import type { Category } from "@easyshop/shared";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { fetchCategories } from "./api";

interface CategoriesContextValue {
  categories: Category[];
  loading: boolean;
}

const CategoriesContext = createContext<CategoriesContextValue>({
  categories: [],
  loading: true,
});

/**
 * The category list drives the header nav and the footer, so it is fetched
 * once at the shell level instead of per page.
 */
export function CategoriesProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetchCategories(controller.signal)
      .then(setCategories)
      .catch(() => undefined)
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const value = useMemo(() => ({ categories, loading }), [categories, loading]);
  return <CategoriesContext.Provider value={value}>{children}</CategoriesContext.Provider>;
}

export function useCategories(): CategoriesContextValue {
  return useContext(CategoriesContext);
}
