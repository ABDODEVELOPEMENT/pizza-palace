import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Product } from '@/types';
import { CATEGORIES, PRODUCTS } from '@/data/menu';
import { orderMode } from '@/lib/orderService';

type MenuItem = Product & { available?: boolean };

interface MenuValue {
  products: MenuItem[];
  categories: typeof CATEGORIES;
  /** True once the live menu has loaded (always true in demo mode). */
  ready: boolean;
  getProduct: (slug: string) => MenuItem | undefined;
  getById: (id: string) => MenuItem | undefined;
  isSoldOut: (id: string) => boolean;
}

const MenuContext = createContext<MenuValue | null>(null);

const API_URL = (import.meta.env.VITE_ORDER_API_URL as string | undefined)?.trim();
const MENU_URL = API_URL?.replace(/\/orders$/, '/menu');

/**
 * The menu the restaurant manages in the dashboard. Starts with the built-in menu so the first
 * paint is instant, then swaps in the live one. Without an API (demo mode) the built-in menu is used.
 */
export function MenuProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<MenuItem[]>(PRODUCTS);
  const [ready, setReady] = useState(orderMode === 'demo');

  useEffect(() => {
    if (!MENU_URL) return;
    const ctrl = new AbortController();
    fetch(MENU_URL, { signal: ctrl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ products: MenuItem[] }>) : Promise.reject()))
      .then((d) => setProducts(d.products))
      .catch(() => undefined) // keep the built-in menu
      .finally(() => !ctrl.signal.aborted && setReady(true));
    return () => ctrl.abort();
  }, []);

  const value = useMemo<MenuValue>(() => {
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    const byId = new Map(products.map((p) => [p.id, p]));
    return {
      products,
      categories: CATEGORIES.filter((c) => products.some((p) => p.category === c.id)),
      ready,
      getProduct: (slug) => bySlug.get(slug),
      getById: (id) => byId.get(id),
      isSoldOut: (id) => byId.get(id)?.available === false,
    };
  }, [products, ready]);

  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
}

export function useMenu() {
  const ctx = useContext(MenuContext);
  if (!ctx) throw new Error('useMenu must be used inside <MenuProvider>');
  return ctx;
}
