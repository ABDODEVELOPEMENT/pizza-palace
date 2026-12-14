import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { API_BASE } from '@/lib/orderService';
import { DEFAULT_SETTINGS, openingStatus, type Branch, type DeliveryZone, type PublicSettings } from '@/lib/settings';

interface SettingsValue extends PublicSettings {
  /** True once the restaurant's saved settings have loaded (always true in demo mode). */
  ready: boolean;
  zone: (id: string | null | undefined) => DeliveryZone | undefined;
  branch: (id: string | null | undefined) => Branch | undefined;
  /** Cheapest active delivery fee, shown as "from …" before a neighbourhood is chosen. */
  minDeliveryFee: number;
}

const demo: PublicSettings = {
  ...DEFAULT_SETTINGS,
  delivery: { ...DEFAULT_SETTINGS.delivery, zones: DEFAULT_SETTINGS.delivery.zones.filter((z) => z.active) },
  status: openingStatus(DEFAULT_SETTINGS.hours),
};

const SettingsContext = createContext<SettingsValue | null>(null);

/**
 * Contact details, branches, opening hours and delivery zones the owner manages in the
 * dashboard. The open/closed status is recomputed every minute in the browser.
 */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<PublicSettings>(demo);
  const [ready, setReady] = useState(!API_BASE);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!API_BASE) return;
    const ctrl = new AbortController();
    fetch(`${API_BASE}/settings`, { signal: ctrl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<PublicSettings>) : Promise.reject()))
      .then(setSettings)
      .catch(() => undefined) // keep the defaults; the server still enforces the real rules
      .finally(() => !ctrl.signal.aborted && setReady(true));
    return () => ctrl.abort();
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const value = useMemo<SettingsValue>(() => {
    const zones = new Map(settings.delivery.zones.map((z) => [z.id, z]));
    const branches = new Map(settings.branches.map((b) => [b.id, b]));
    const fees = settings.delivery.zones.map((z) => z.fee);
    return {
      ...settings,
      // `tick` re-runs this every minute so "Open until …" stays true.
      status: tick >= 0 ? openingStatus(settings.hours) : settings.status,
      ready,
      zone: (id) => (id ? zones.get(id) : undefined),
      branch: (id) => (id ? branches.get(id) : undefined),
      minDeliveryFee: fees.length ? Math.min(...fees) : 0,
    };
  }, [settings, ready, tick]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}
