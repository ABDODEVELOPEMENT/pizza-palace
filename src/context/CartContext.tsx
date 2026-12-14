import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from 'react';
import type { CartLine, Fulfilment } from '@/types';
import { cartReducer, computeTotals, INITIAL_CART, type CartState, type PromoRule } from '@/lib/cart';
import { rulesFor, type DeliveryZone } from '@/lib/settings';
import { useSettings } from './SettingsContext';
import { useToast } from './ToastContext';

const KEY = 'pizza-palace:cart';

interface CartContextValue extends CartState {
  totals: ReturnType<typeof computeTotals>;
  /** The chosen delivery neighbourhood, if it is still offered. */
  zone: DeliveryZone | undefined;
  /** Minimum order for delivery in the chosen zone (centimes, 0 = none). */
  minOrder: number;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  /** Adds a line. `reveal` opens the cart drawer instead of only showing a toast. */
  add: (line: CartLine, opts?: { reveal?: boolean }) => void;
  setQty: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  applyPromo: (code: string, rule: PromoRule) => void;
  removePromo: () => void;
  setFulfilment: (value: Fulfilment) => void;
  setZone: (zoneId: string | null) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function load(): CartState {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...INITIAL_CART, ...(JSON.parse(raw) as CartState) } : INITIAL_CART;
  } catch {
    return INITIAL_CART;
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, undefined, load);
  const [isDrawerOpen, setDrawerOpen] = useState(false);
  const { notify } = useToast();
  const settings = useSettings();

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage unavailable */
    }
  }, [state]);

  const add = useCallback(
    (line: CartLine, opts?: { reveal?: boolean }) => {
      dispatch({ type: 'add', line });
      if (opts?.reveal) setDrawerOpen(true);
      else notify(`${line.quantity} × ${line.name} added to your order`);
    },
    [notify],
  );

  const zone = settings.zone(state.zoneId);
  // Before a neighbourhood is chosen, show the cheapest fee ("from …"); checkout asks for the zone.
  const rules = useMemo(
    () => rulesFor(settings, zone ?? { fee: settings.minDeliveryFee, minOrder: 0 }, state.promoRule ?? null),
    [settings, zone, state.promoRule],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      ...state,
      totals: computeTotals(state, rules),
      zone,
      minOrder: rules.minOrder,
      isDrawerOpen,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
      add,
      setQty: (key, quantity) => dispatch({ type: 'setQty', key, quantity }),
      remove: (key) => dispatch({ type: 'remove', key }),
      clear: () => dispatch({ type: 'clear' }),
      applyPromo: (code, rule) => dispatch({ type: 'applyPromo', code, rule }),
      removePromo: () => dispatch({ type: 'removePromo' }),
      setFulfilment: (value) => dispatch({ type: 'setFulfilment', value }),
      setZone: (zoneId) => dispatch({ type: 'setZone', zoneId }),
    }),
    [state, rules, zone, isDrawerOpen, add],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
