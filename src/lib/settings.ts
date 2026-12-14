/**
 * Restaurant settings, shared by the storefront, the dashboard and the API.
 * Framework-free and unit-tested. Values live in the `settings` table; until the owner saves a
 * section, the defaults below apply (and the dashboard says so).
 */
import { BRAND, LOCATIONS } from '@/data/site';
import { DEFAULT_RULES, type PricingRules, type PromoRule } from './cart';

export interface ContactSettings {
  phone: string;
  email: string;
  /** Number for wa.me links, digits only with country code (e.g. 212625218443). Empty = hidden. */
  whatsapp: string;
  instagram: string;
  facebook: string;
  tiktok: string;
}

export interface Branch {
  id: string;
  name: string;
  street: string;
  city: string;
  phone: string;
  lat: number;
  lng: number;
  /** Guests can choose this branch for pickup. */
  pickup: boolean;
  image?: string;
}

export interface DayHours {
  closed: boolean;
  /** "HH:MM", 24h. A close time at or before open means "after midnight". */
  open: string;
  close: string;
}

export interface HoursSettings {
  /** Index 0 = Sunday … 6 = Saturday. */
  days: DayHours[];
}

export interface DeliveryZone {
  id: string;
  name: string;
  /** Centimes. */
  fee: number;
  /** Minimum order in centimes (after discount). 0 = none. */
  minOrder: number;
  branchId: string;
  active: boolean;
}

export interface DeliverySettings {
  enabled: boolean;
  /** Centimes; null = no free delivery. */
  freeThreshold: number | null;
  etaMinutes: number;
  zones: DeliveryZone[];
}

export interface PromoSettings {
  codes: PromoRule[];
}

export interface Settings {
  contact: ContactSettings;
  branches: Branch[];
  hours: HoursSettings;
  delivery: DeliverySettings;
  promos: PromoSettings;
}

/** What browsers receive: no promo list (codes are checked one at a time) and only active zones. */
export type PublicSettings = Omit<Settings, 'promos'> & { status: { open: boolean; label: string } };

export type SettingsKey = keyof Settings;
export const SETTINGS_KEYS: SettingsKey[] = ['contact', 'branches', 'hours', 'delivery', 'promos'];

export const TIMEZONE = 'Africa/Casablanca';
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const day = (open: string, close: string): DayHours => ({ closed: false, open, close });

export const DEFAULT_SETTINGS: Settings = {
  contact: {
    phone: BRAND.phone,
    email: BRAND.email,
    whatsapp: '',
    instagram: '',
    facebook: '',
    tiktok: '',
  },
  branches: LOCATIONS.map((l) => ({
    id: l.id,
    name: l.name,
    street: l.street,
    city: l.city,
    phone: l.phone,
    lat: l.lat,
    lng: l.lng,
    pickup: true,
    image: l.image,
  })),
  hours: {
    days: [day('11:00', '23:00'), day('11:00', '23:00'), day('11:00', '23:00'), day('11:00', '23:00'), day('11:00', '23:00'), day('11:00', '00:00'), day('11:00', '00:00')],
  },
  delivery: {
    enabled: true,
    freeThreshold: DEFAULT_RULES.freeDeliveryThreshold,
    etaMinutes: 35,
    zones: LOCATIONS.map((l) => ({
      id: `z-${l.id}`,
      name: l.name.replace('PizzaHub - ', ''),
      fee: DEFAULT_RULES.deliveryFee,
      minOrder: 0,
      branchId: l.id,
      active: true,
    })),
  },
  promos: { codes: DEFAULT_RULES.promos },
};

// ---------------------------------------------------------------------------
// Opening hours
// ---------------------------------------------------------------------------

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Day-of-week and minutes since midnight in the restaurant's timezone. */
export function localNow(now = new Date(), timeZone = TIMEZONE) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '0';
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return { weekday, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

export const formatTime = (hhmm: string) => {
  const m = toMin(hhmm) % (24 * 60);
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, '0');
  return `${h % 12 === 0 ? 12 : h % 12}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
};

/**
 * Is the restaurant open, and when does it next open? Handles closing after midnight
 * (e.g. Friday 11:00–00:30 keeps Saturday 00:15 open).
 */
export function openingStatus(hours: HoursSettings, now = new Date()): { open: boolean; label: string } {
  const { weekday, minutes } = localNow(now);
  const prev = hours.days[(weekday + 6) % 7];
  const today = hours.days[weekday];

  // Still inside yesterday's after-midnight window?
  if (prev && !prev.closed && toMin(prev.close) <= toMin(prev.open) && minutes < toMin(prev.close)) {
    return { open: true, label: `Open until ${formatTime(prev.close)}` };
  }
  if (today && !today.closed) {
    const o = toMin(today.open);
    const c = toMin(today.close);
    const overnight = c <= o;
    if (minutes >= o && (overnight || minutes < c)) return { open: true, label: `Open until ${formatTime(today.close)}` };
    if (minutes < o) return { open: false, label: `Closed — opens today at ${formatTime(today.open)}` };
  }
  for (let i = 1; i <= 7; i++) {
    const d = hours.days[(weekday + i) % 7];
    if (d && !d.closed) {
      const when = i === 1 ? 'tomorrow' : DAY_NAMES[(weekday + i) % 7];
      return { open: false, label: `Closed — opens ${when} at ${formatTime(d.open)}` };
    }
  }
  return { open: false, label: 'Closed' };
}

/** Compact lines for footers: consecutive days with the same hours are grouped. */
export function hoursSummary(hours: HoursSettings): { days: string; time: string }[] {
  const order = [1, 2, 3, 4, 5, 6, 0]; // Monday first
  const short = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const label = (d: DayHours) => (d.closed ? 'Closed' : `${formatTime(d.open)} – ${formatTime(d.close)}`);
  const out: { days: string; time: string; from: number; to: number }[] = [];
  for (const i of order) {
    const d = hours.days[i]!;
    const last = out[out.length - 1];
    if (last && last.time === label(d)) last.to = i;
    else out.push({ days: '', time: label(d), from: i, to: i });
  }
  return out.map((g) => ({ days: g.from === g.to ? short[g.from]! : `${short[g.from]} – ${short[g.to]}`, time: g.time }));
}

// ---------------------------------------------------------------------------
// Pricing rules from settings
// ---------------------------------------------------------------------------

export function rulesFor(
  s: { delivery: Pick<DeliverySettings, 'freeThreshold'>; promos?: PromoSettings },
  zone?: Pick<DeliveryZone, 'fee' | 'minOrder'>,
  promo?: PromoRule | null,
): PricingRules {
  return {
    deliveryFee: zone?.fee ?? DEFAULT_RULES.deliveryFee,
    freeDeliveryThreshold: s.delivery.freeThreshold,
    minOrder: zone?.minOrder ?? 0,
    promos: promo === undefined ? (s.promos?.codes ?? []) : promo ? [promo] : [],
  };
}

// ---------------------------------------------------------------------------
// Validation (used by the API; the dashboard shows the returned messages)
// ---------------------------------------------------------------------------

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const str = (v: unknown, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const int = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? v : NaN);
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const slugId = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

export function validateSettings<K extends SettingsKey>(key: K, raw: unknown): ValidationResult<Settings[K]> {
  const errors: string[] = [];
  const v = (raw ?? {}) as Record<string, unknown>;
  let value: unknown;

  switch (key) {
    case 'contact': {
      const email = str(v.email, 120);
      const phone = str(v.phone, 30);
      const whatsapp = str(v.whatsapp, 20).replace(/\D/g, '');
      if (phone.replace(/\D/g, '').length < 9) errors.push('Enter the restaurant phone number.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.push('Enter a valid contact email.');
      if (whatsapp && (whatsapp.length < 11 || whatsapp.length > 15)) errors.push('WhatsApp number must include the country code, e.g. 212612345678.');
      const url = (u: unknown, label: string) => {
        const s = str(u, 200);
        if (s && !/^https:\/\/[\w.-]+\//.test(s)) errors.push(`${label} must be a full https:// link.`);
        return s;
      };
      value = { phone, email, whatsapp, instagram: url(v.instagram, 'Instagram'), facebook: url(v.facebook, 'Facebook'), tiktok: url(v.tiktok, 'TikTok') };
      break;
    }
    case 'branches': {
      const list = Array.isArray(raw) ? raw.slice(0, 20) : [];
      if (!list.length) errors.push('Add at least one branch.');
      const ids = new Set<string>();
      value = list.map((b: Record<string, unknown>, i) => {
        const name = str(b.name, 60);
        const lat = Number(b.lat);
        const lng = Number(b.lng);
        if (name.length < 2) errors.push(`Branch ${i + 1}: name is required.`);
        if (str(b.street).length < 3) errors.push(`Branch ${i + 1}: street address is required.`);
        if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180)
          errors.push(`Branch ${i + 1}: map position must be valid latitude/longitude.`);
        let id = str(b.id, 40) || slugId(name) || `branch-${i + 1}`;
        while (ids.has(id)) id = `${id}-${i + 1}`;
        ids.add(id);
        const image = str(b.image, 300);
        return {
          id,
          name,
          street: str(b.street),
          city: str(b.city),
          phone: str(b.phone, 30),
          lat,
          lng,
          pickup: b.pickup !== false,
          ...(image && /^\/(uploads|images)\//.test(image) ? { image } : {}),
        } satisfies Branch;
      });
      break;
    }
    case 'hours': {
      const days = Array.isArray(v.days) ? v.days : [];
      if (days.length !== 7) errors.push('Opening hours need all 7 days.');
      value = {
        days: days.slice(0, 7).map((d: Record<string, unknown>, i) => {
          const open = str(d.open, 5);
          const close = str(d.close, 5);
          if (!d.closed && (!HHMM.test(open) || !HHMM.test(close))) errors.push(`${DAY_NAMES[i]}: use 24h times like 11:00 and 23:30.`);
          return { closed: d.closed === true, open: HHMM.test(open) ? open : '11:00', close: HHMM.test(close) ? close : '23:00' };
        }),
      };
      break;
    }
    case 'delivery': {
      const free = v.freeThreshold === null || v.freeThreshold === '' ? null : int(v.freeThreshold);
      const eta = int(v.etaMinutes);
      if (free !== null && (Number.isNaN(free) || free < 0 || free > 1_000_000)) errors.push('Free-delivery threshold must be a positive amount.');
      if (Number.isNaN(eta) || eta < 5 || eta > 240) errors.push('Delivery time must be between 5 and 240 minutes.');
      const zones = Array.isArray(v.zones) ? v.zones.slice(0, 100) : [];
      const ids = new Set<string>();
      value = {
        enabled: v.enabled !== false,
        freeThreshold: free,
        etaMinutes: Number.isNaN(eta) ? 35 : eta,
        zones: zones.map((z: Record<string, unknown>, i) => {
          const name = str(z.name, 60);
          const fee = int(z.fee);
          const min = int(z.minOrder);
          if (name.length < 2) errors.push(`Zone ${i + 1}: name is required.`);
          if (Number.isNaN(fee) || fee < 0 || fee > 100_000) errors.push(`Zone ${i + 1}: fee must be between 0 and 1,000 DH.`);
          if (Number.isNaN(min) || min < 0 || min > 1_000_000) errors.push(`Zone ${i + 1}: minimum order is invalid.`);
          if (!str(z.branchId, 40)) errors.push(`Zone ${i + 1}: choose the branch that delivers it.`);
          let id = str(z.id, 40) || `z-${slugId(name) || i + 1}`;
          while (ids.has(id)) id = `${id}-${i + 1}`;
          ids.add(id);
          return { id, name, fee: Number.isNaN(fee) ? 0 : fee, minOrder: Number.isNaN(min) ? 0 : min, branchId: str(z.branchId, 40), active: z.active !== false } satisfies DeliveryZone;
        }),
      };
      break;
    }
    case 'promos': {
      const codes = Array.isArray(v.codes) ? v.codes.slice(0, 100) : [];
      const seen = new Set<string>();
      value = {
        codes: codes.map((p: Record<string, unknown>, i) => {
          const code = str(p.code, 24).toUpperCase().replace(/\s/g, '');
          const percent = int(p.percent);
          const min = p.minSubtotal === undefined || p.minSubtotal === null || p.minSubtotal === '' ? undefined : int(p.minSubtotal);
          const expiresAt = str(p.expiresAt, 10);
          if (!/^[A-Z0-9_-]{3,24}$/.test(code)) errors.push(`Promo ${i + 1}: code must be 3–24 letters or digits.`);
          if (seen.has(code)) errors.push(`Promo ${code} is listed twice.`);
          seen.add(code);
          if (Number.isNaN(percent) || percent < 1 || percent > 90) errors.push(`Promo ${code || i + 1}: discount must be 1–90%.`);
          if (min !== undefined && (Number.isNaN(min) || min < 0)) errors.push(`Promo ${code || i + 1}: minimum order is invalid.`);
          if (expiresAt && !/^\d{4}-\d{2}-\d{2}$/.test(expiresAt)) errors.push(`Promo ${code || i + 1}: expiry must be a date.`);
          return {
            code,
            percent: Number.isNaN(percent) ? 0 : percent,
            label: str(p.label, 80) || `${percent}% off${min ? ` orders over ${min / 100} DH` : ' your order'}`,
            ...(min ? { minSubtotal: min } : {}),
            active: p.active !== false,
            ...(expiresAt ? { expiresAt } : {}),
          } satisfies PromoRule;
        }),
      };
      break;
    }
  }
  return errors.length ? { ok: false, errors: [...new Set(errors)] } : { ok: true, value: value as Settings[K] };
}

/** Cross-section check: every delivery zone must point at an existing branch. */
export function checkZoneBranches(delivery: DeliverySettings, branches: Branch[]): string[] {
  const ids = new Set(branches.map((b) => b.id));
  return delivery.zones.filter((z) => !ids.has(z.branchId)).map((z) => `Zone "${z.name}" points to a branch that no longer exists.`);
}

export const mapEmbed = (lat: number, lng: number, zoom = 0.02) =>
  `https://www.openstreetmap.org/export/embed.html?bbox=${lng - zoom}%2C${lat - zoom / 1.6}%2C${lng + zoom}%2C${
    lat + zoom / 1.6
  }&layer=mapnik&marker=${lat}%2C${lng}`;

export const directionsUrl = (b: Pick<Branch, 'lat' | 'lng'>) =>
  `https://www.openstreetmap.org/directions?route=%3B${b.lat}%2C${b.lng}#map=15/${b.lat}/${b.lng}`;

export const telHref = (phone: string) => {
  const d = phone.replace(/\D/g, '');
  return `tel:${d.startsWith('0') ? `+212${d.slice(1)}` : d.startsWith('212') ? `+${d}` : d}`;
};
