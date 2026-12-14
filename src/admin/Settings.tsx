import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, ImagePlus, Loader2, Plus, Trash2 } from 'lucide-react';
import type { PromoRule } from '@/lib/cart';
import { cn, formatPrice } from '@/lib/format';
import {
  DAY_NAMES,
  hoursSummary,
  openingStatus,
  type Branch,
  type ContactSettings,
  type DeliverySettings,
  type HoursSettings,
  type Settings,
  type SettingsKey,
} from '@/lib/settings';
import { useToast } from '@/context/ToastContext';
import { api, ApiError, uploadImage, useApi } from './api';
import { LoadError } from './ui';

interface SettingsResponse {
  settings: Settings;
  saved: Partial<Record<SettingsKey, string>>;
}

const TABS: { key: SettingsKey; label: string; intro: string }[] = [
  { key: 'contact', label: 'Contact', intro: 'Shown in the header, footer and contact page, and used for "call us" links.' },
  { key: 'hours', label: 'Opening hours', intro: 'Online orders are only accepted while you are open. Times are Morocco time.' },
  { key: 'delivery', label: 'Delivery zones', intro: 'Guests pick their neighbourhood at checkout; each one has its own fee and minimum order.' },
  { key: 'branches', label: 'Branches', intro: 'Your restaurants: addresses, map position and whether guests can collect there.' },
  { key: 'promos', label: 'Promo codes', intro: 'Codes are checked by the server — they never appear on the website.' },
];

/** "15", "15.50", "15,50 DH" → centimes. Empty → null. */
const toCents = (v: string) => {
  const t = v.replace(/dh|mad|\s/gi, '').replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
};
const toDh = (c: number | null | undefined) => (c === null || c === undefined ? '' : String(c / 100));

const savedAt = (iso?: string) =>
  iso ? `Saved ${new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))}` : null;

function Field({ id, label, hint, children }: { id?: string; label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

function Toggle({ on, onChange, label, onText = 'On', offText = 'Off' }: { on: boolean; onChange: (v: boolean) => void; label: string; onText?: string; offText?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={cn('switch', on && 'is-on')} onClick={() => onChange(!on)}>
      <span className="switch__knob" />
      <span className="switch__text">{on ? onText : offText}</span>
    </button>
  );
}

function SaveBar({ saving, errors, dirty }: { saving: boolean; errors: string[]; dirty: boolean }) {
  return (
    <div className="sform__save">
      {errors.length > 0 && (
        <div className="a-error" role="alert">
          <AlertCircle size={16} aria-hidden />
          <ul>
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      <button type="submit" className="a-btn a-btn--primary" disabled={saving || !dirty}>
        {saving ? <Loader2 size={16} className="spin" /> : null} {saving ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const { data, error, reload, setData } = useApi<SettingsResponse>('/admin/settings');
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.key === params.get('tab'))?.key ?? 'contact') as SettingsKey;

  useEffect(() => {
    document.title = 'Settings · PizzaHub dashboard';
  }, []);

  if (error && !data) return <LoadError message={error} onRetry={() => reload()} />;
  if (!data) return <div className="skeleton" style={{ height: 480 }} />;

  const current = TABS.find((t) => t.key === tab)!;
  const unsaved = TABS.filter((t) => !data.saved[t.key]);

  return (
    <>
      <div className="a-head">
        <div>
          <p className="a-head__eyebrow">Restaurant</p>
          <h1>Settings</h1>
        </div>
      </div>

      {unsaved.length > 0 && (
        <div className="a-card sform__setup" role="status">
          <strong>Finish setting up</strong>
          <span>
            These sections still show the template&apos;s example values on your website: {unsaved.map((t) => t.label).join(', ')}. Check
            each one and press Save.
          </span>
        </div>
      )}

      <div className="a-tabs" role="tablist" aria-label="Settings sections" style={{ marginBottom: 16 }}>
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={t.key === tab} onClick={() => setParams({ tab: t.key }, { replace: true })}>
            {t.label}
            {!data.saved[t.key] && <span className="sform__dot" aria-label="(not saved yet)" />}
          </button>
        ))}
      </div>

      <section className="a-card sform" role="tabpanel" aria-label={current.label}>
        <div className="a-card__head">
          <h2>{current.label}</h2>
          <span className="a-card__meta">{savedAt(data.saved[tab]) ?? 'Not saved yet — showing defaults'}</span>
        </div>
        <p className="a-intro">{current.intro}</p>
        <Section key={tab} tab={tab} data={data} onSaved={setData} />
      </section>
      <p className="a-footnote">Changes apply to new orders straight away. Visitors see them when they next load a page.</p>
    </>
  );
}

function Section({ tab, data, onSaved }: { tab: SettingsKey; data: SettingsResponse; onSaved: (d: SettingsResponse) => void }) {
  const { notify } = useToast();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const save = async (value: unknown) => {
    setSaving(true);
    setErrors([]);
    try {
      const res = await api<SettingsResponse>(`/admin/settings/${tab}`, { method: 'PUT', body: JSON.stringify(value) });
      onSaved(res);
      notify(`${TABS.find((t) => t.key === tab)!.label} saved`);
      return true;
    } catch (e) {
      const list = e instanceof ApiError && e.errors ? Object.values(e.errors) : [(e as Error).message];
      setErrors(list);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const props = { saving, errors, setErrors, save, fresh: !data.saved[tab] };
  switch (tab) {
    case 'contact':
      return <ContactForm initial={data.settings.contact} {...props} />;
    case 'hours':
      return <HoursForm initial={data.settings.hours} {...props} />;
    case 'delivery':
      return <DeliveryForm initial={data.settings.delivery} branches={data.settings.branches} {...props} />;
    case 'branches':
      return <BranchesForm initial={data.settings.branches} zonesUsing={data.settings.delivery.zones.map((z) => z.branchId)} {...props} />;
    case 'promos':
      return <PromosForm initial={data.settings.promos.codes} {...props} />;
  }
}

interface FormProps {
  /** Never saved: the form shows defaults, and saving confirms them. */
  fresh: boolean;
  saving: boolean;
  errors: string[];
  setErrors: (e: string[]) => void;
  save: (value: unknown) => Promise<boolean>;
}

/** Form state that remembers whether it differs from what was loaded. */
function useDraft<T>(initial: T) {
  const [draft, setDraft] = useState<T>(initial);
  const base = useRef(JSON.stringify(initial));
  const dirty = JSON.stringify(draft) !== base.current;
  const commit = () => {
    base.current = JSON.stringify(draft);
  };
  return [draft, setDraft, dirty, commit] as const;
}

// ----------------------------------------------------------------------------- Contact
function ContactForm({ initial, fresh, saving, errors, save }: FormProps & { initial: ContactSettings }) {
  const [c, setC, dirty, commit] = useDraft(initial);
  const bind = (k: keyof ContactSettings) => ({ id: `st-${k}`, className: 'input', value: c[k], onChange: (e: { target: { value: string } }) => setC({ ...c, [k]: e.target.value }) });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await save(c)) commit();
  };
  return (
    <form onSubmit={submit} noValidate className="sform__body">
      <div className="pform__row">
        <Field id="st-phone" label="Phone" hint="Shown everywhere and used for tap-to-call.">
          <input {...bind('phone')} type="tel" inputMode="tel" placeholder="06 12 34 56 78" />
        </Field>
        <Field id="st-email" label="Email" hint="Public contact address.">
          <input {...bind('email')} type="email" />
        </Field>
      </div>
      <div className="pform__row">
        <Field id="st-whatsapp" label={<>WhatsApp <small>optional</small></>} hint="With country code, e.g. 212612345678.">
          <input {...bind('whatsapp')} inputMode="numeric" placeholder="212612345678" />
        </Field>
        <Field id="st-instagram" label={<>Instagram <small>optional</small></>}>
          <input {...bind('instagram')} placeholder="https://www.instagram.com/yourpage/" />
        </Field>
      </div>
      <div className="pform__row">
        <Field id="st-facebook" label={<>Facebook <small>optional</small></>}>
          <input {...bind('facebook')} placeholder="https://www.facebook.com/yourpage/" />
        </Field>
        <Field id="st-tiktok" label={<>TikTok <small>optional</small></>}>
          <input {...bind('tiktok')} placeholder="https://www.tiktok.com/@yourpage" />
        </Field>
      </div>
      <p className="hint">Social links you leave empty are hidden on the website.</p>
      <SaveBar saving={saving} errors={errors} dirty={dirty || fresh} />
    </form>
  );
}

// ------------------------------------------------------------------------------- Hours
function HoursForm({ initial, fresh, saving, errors, save }: FormProps & { initial: HoursSettings }) {
  const [h, setH, dirty, commit] = useDraft(initial);
  const order = [1, 2, 3, 4, 5, 6, 0];
  const setDay = (i: number, patch: Partial<HoursSettings['days'][number]>) =>
    setH({ days: h.days.map((d, j) => (j === i ? { ...d, ...patch } : d)) });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await save(h)) commit();
  };
  const status = openingStatus(h);
  return (
    <form onSubmit={submit} noValidate className="sform__body">
      <ul className="sform__hours">
        {order.map((i) => {
          const d = h.days[i]!;
          const overnight = !d.closed && d.close <= d.open;
          return (
            <li key={i}>
              <strong>{DAY_NAMES[i]}</strong>
              <Toggle on={!d.closed} onChange={(v) => setDay(i, { closed: !v })} label={`Open on ${DAY_NAMES[i]}`} onText="Open" offText="Closed" />
              <input
                type="time"
                className="input"
                aria-label={`${DAY_NAMES[i]} opening time`}
                value={d.open}
                disabled={d.closed}
                onChange={(e) => setDay(i, { open: e.target.value })}
              />
              <span aria-hidden>–</span>
              <input
                type="time"
                className="input"
                aria-label={`${DAY_NAMES[i]} closing time`}
                value={d.close}
                disabled={d.closed}
                onChange={(e) => setDay(i, { close: e.target.value })}
              />
              <small className="muted">{overnight ? 'closes after midnight' : ''}</small>
            </li>
          );
        })}
      </ul>
      <p className="hint">
        With these hours: <strong>{status.label}</strong>. Website shows:{' '}
        {hoursSummary(h)
          .map((g) => `${g.days} ${g.time}`)
          .join(' · ')}
      </p>
      <SaveBar saving={saving} errors={errors} dirty={dirty || fresh} />
    </form>
  );
}

// ---------------------------------------------------------------------------- Delivery
interface ZoneDraft {
  id: string;
  name: string;
  fee: string;
  minOrder: string;
  branchId: string;
  active: boolean;
}

function DeliveryForm({ initial, branches, fresh, saving, errors, setErrors, save }: FormProps & { initial: DeliverySettings; branches: Branch[] }) {
  const toDraft = (d: DeliverySettings) => ({
    enabled: d.enabled,
    freeThreshold: toDh(d.freeThreshold),
    etaMinutes: String(d.etaMinutes),
    zones: d.zones.map((z) => ({ ...z, fee: toDh(z.fee), minOrder: z.minOrder ? toDh(z.minOrder) : '' })) as ZoneDraft[],
  });
  const [d, setD, dirty, commit] = useDraft(toDraft(initial));
  const setZone = (i: number, patch: Partial<ZoneDraft>) => setD({ ...d, zones: d.zones.map((z, j) => (j === i ? { ...z, ...patch } : z)) });
  const addZone = () => setD({ ...d, zones: [...d.zones, { id: '', name: '', fee: '15', minOrder: '', branchId: branches[0]?.id ?? '', active: true }] });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const local: string[] = [];
    const money = (v: string, label: string) => {
      const c = toCents(v);
      if (Number.isNaN(c)) local.push(`${label}: enter an amount in DH.`);
      return c;
    };
    const value = {
      enabled: d.enabled,
      freeThreshold: money(d.freeThreshold, 'Free delivery'),
      etaMinutes: Number(d.etaMinutes),
      zones: d.zones.map((z, i) => ({
        ...z,
        fee: money(z.fee, `Zone ${i + 1} fee`) ?? 0,
        minOrder: money(z.minOrder, `Zone ${i + 1} minimum`) ?? 0,
      })),
    };
    if (local.length) return setErrors(local);
    if (await save(value)) commit();
  };

  return (
    <form onSubmit={submit} noValidate className="sform__body">
      <div className="sform__inline">
        <Toggle on={d.enabled} onChange={(v) => setD({ ...d, enabled: v })} label="Accept delivery orders" onText="Delivery on" offText="Pickup only" />
        <Field id="st-free" label="Free delivery from (DH)" hint="Leave empty for no free delivery.">
          <input id="st-free" className="input" inputMode="decimal" value={d.freeThreshold} onChange={(e) => setD({ ...d, freeThreshold: e.target.value })} />
        </Field>
        <Field id="st-eta" label="Delivery time (minutes)">
          <input id="st-eta" className="input" inputMode="numeric" value={d.etaMinutes} onChange={(e) => setD({ ...d, etaMinutes: e.target.value })} />
        </Field>
      </div>

      <div className="a-table-wrap">
        <table className="a-table sform__table">
          <thead>
            <tr>
              <th scope="col">Neighbourhood</th>
              <th scope="col">Fee (DH)</th>
              <th scope="col">Minimum (DH)</th>
              <th scope="col">Delivered by</th>
              <th scope="col">Offered</th>
              <th scope="col">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {d.zones.map((z, i) => (
              <tr key={z.id || `new-${i}`}>
                <td>
                  <input className="input" aria-label={`Zone ${i + 1} name`} value={z.name} placeholder="e.g. Maârif" onChange={(e) => setZone(i, { name: e.target.value })} />
                </td>
                <td>
                  <input className="input" aria-label={`Zone ${i + 1} fee`} inputMode="decimal" value={z.fee} onChange={(e) => setZone(i, { fee: e.target.value })} />
                </td>
                <td>
                  <input className="input" aria-label={`Zone ${i + 1} minimum order`} inputMode="decimal" placeholder="none" value={z.minOrder} onChange={(e) => setZone(i, { minOrder: e.target.value })} />
                </td>
                <td>
                  <select className="input" aria-label={`Zone ${i + 1} branch`} value={z.branchId} onChange={(e) => setZone(i, { branchId: e.target.value })}>
                    {!branches.some((b) => b.id === z.branchId) && <option value={z.branchId}>— choose —</option>}
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name.replace('PizzaHub - ', '')}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <Toggle on={z.active} onChange={(v) => setZone(i, { active: v })} label={`Offer delivery to ${z.name || `zone ${i + 1}`}`} onText="Yes" offText="Hidden" />
                </td>
                <td>
                  <button type="button" className="a-icon" aria-label={`Remove ${z.name || `zone ${i + 1}`}`} onClick={() => setD({ ...d, zones: d.zones.filter((_, j) => j !== i) })}>
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" className="a-btn a-btn--sm" onClick={addZone} style={{ justifySelf: 'start' }}>
        <Plus size={14} /> Add neighbourhood
      </button>
      <SaveBar saving={saving} errors={errors} dirty={dirty || fresh} />
    </form>
  );
}

// ---------------------------------------------------------------------------- Branches
type BranchDraft = Omit<Branch, 'lat' | 'lng'> & { lat: string; lng: string };

function BranchesForm({ initial, zonesUsing, fresh, saving, errors, save }: FormProps & { initial: Branch[]; zonesUsing: string[] }) {
  const [list, setList, dirty, commit] = useDraft<BranchDraft[]>(initial.map((b) => ({ ...b, lat: String(b.lat), lng: String(b.lng) })));
  const [uploading, setUploading] = useState<number | null>(null);
  const { notify } = useToast();
  const setB = (i: number, patch: Partial<BranchDraft>) => setList(list.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  const add = () => setList([...list, { id: '', name: '', street: '', city: '', phone: '', lat: '', lng: '', pickup: true }]);

  const onFile = async (i: number, file?: File) => {
    if (!file) return;
    setUploading(i);
    try {
      setB(i, { image: await uploadImage(file) });
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setUploading(null);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = list.map((b) => ({ ...b, lat: Number(b.lat.replace(',', '.')), lng: Number(b.lng.replace(',', '.')) }));
    if (await save(value)) commit();
  };

  return (
    <form onSubmit={submit} noValidate className="sform__body">
      {list.map((b, i) => {
        const inUse = !!b.id && zonesUsing.includes(b.id);
        return (
          <fieldset key={b.id || `new-${i}`} className="sform__branch">
            <legend>{b.name || `New branch`}</legend>
            <div className="sform__branch-grid">
              <label className="sform__photo">
                {b.image ? <img src={b.image} alt="" /> : <ImagePlus size={20} aria-hidden />}
                <span>{uploading === i ? 'Uploading…' : b.image ? 'Change photo' : 'Add photo'}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void onFile(i, e.target.files?.[0])} />
              </label>
              <div className="sform__body">
                <div className="pform__row">
                  <Field id={`br-name-${i}`} label="Name">
                    <input id={`br-name-${i}`} className="input" value={b.name} onChange={(e) => setB(i, { name: e.target.value })} />
                  </Field>
                  <Field id={`br-phone-${i}`} label={<>Phone <small>optional</small></>}>
                    <input id={`br-phone-${i}`} className="input" type="tel" value={b.phone} onChange={(e) => setB(i, { phone: e.target.value })} />
                  </Field>
                </div>
                <div className="pform__row">
                  <Field id={`br-street-${i}`} label="Street address">
                    <input id={`br-street-${i}`} className="input" value={b.street} onChange={(e) => setB(i, { street: e.target.value })} />
                  </Field>
                  <Field id={`br-city-${i}`} label="City">
                    <input id={`br-city-${i}`} className="input" value={b.city} placeholder="Casablanca" onChange={(e) => setB(i, { city: e.target.value })} />
                  </Field>
                </div>
                <div className="pform__row">
                  <Field id={`br-lat-${i}`} label="Latitude" hint="In Google Maps, right-click your door and copy the numbers.">
                    <input id={`br-lat-${i}`} className="input" inputMode="decimal" value={b.lat} placeholder="33.5731" onChange={(e) => setB(i, { lat: e.target.value })} />
                  </Field>
                  <Field id={`br-lng-${i}`} label="Longitude">
                    <input id={`br-lng-${i}`} className="input" inputMode="decimal" value={b.lng} placeholder="-7.5898" onChange={(e) => setB(i, { lng: e.target.value })} />
                  </Field>
                </div>
                <div className="sform__inline">
                  <Toggle on={b.pickup} onChange={(v) => setB(i, { pickup: v })} label={`Pickup at ${b.name || 'this branch'}`} onText="Pickup available" offText="No pickup" />
                  <button
                    type="button"
                    className="a-btn--ghost-danger"
                    disabled={inUse || list.length === 1}
                    title={inUse ? 'Move its delivery zones to another branch first.' : undefined}
                    onClick={() => setList(list.filter((_, j) => j !== i))}
                  >
                    <Trash2 size={14} /> Remove branch
                  </button>
                </div>
                {inUse && <p className="hint">Delivers at least one neighbourhood — reassign those zones before removing it.</p>}
              </div>
            </div>
          </fieldset>
        );
      })}
      <button type="button" className="a-btn a-btn--sm" onClick={add} style={{ justifySelf: 'start' }}>
        <Plus size={14} /> Add branch
      </button>
      <SaveBar saving={saving} errors={errors} dirty={dirty || fresh} />
    </form>
  );
}

// ------------------------------------------------------------------------------ Promos
interface PromoDraft {
  code: string;
  label: string;
  percent: string;
  minSubtotal: string;
  expiresAt: string;
  active: boolean;
}

function PromosForm({ initial, fresh, saving, errors, setErrors, save }: FormProps & { initial: PromoRule[] }) {
  const [list, setList, dirty, commit] = useDraft<PromoDraft[]>(
    initial.map((p) => ({
      code: p.code,
      label: p.label,
      percent: String(p.percent),
      minSubtotal: toDh(p.minSubtotal),
      expiresAt: p.expiresAt ?? '',
      active: p.active !== false,
    })),
  );
  const setP = (i: number, patch: Partial<PromoDraft>) => setList(list.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const today = new Date().toISOString().slice(0, 10);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const local: string[] = [];
    const value = {
      codes: list.map((p, i) => {
        const min = toCents(p.minSubtotal);
        if (Number.isNaN(min)) local.push(`Promo ${p.code || i + 1}: minimum order must be an amount in DH.`);
        return { code: p.code, label: p.label, percent: Number(p.percent), minSubtotal: min ?? undefined, expiresAt: p.expiresAt, active: p.active };
      }),
    };
    if (local.length) return setErrors(local);
    if (await save(value)) commit();
  };

  return (
    <form onSubmit={submit} noValidate className="sform__body">
      {list.length === 0 ? (
        <p className="muted">No promo codes. Add one to run an offer.</p>
      ) : (
        <div className="a-table-wrap">
          <table className="a-table sform__table">
            <thead>
              <tr>
                <th scope="col">Code</th>
                <th scope="col">% off</th>
                <th scope="col">Min. order (DH)</th>
                <th scope="col">Last day</th>
                <th scope="col">Description guests see</th>
                <th scope="col">Active</th>
                <th scope="col">
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((p, i) => {
                const expired = !!p.expiresAt && p.expiresAt < today;
                return (
                  <tr key={i}>
                    <td>
                      <input className="input" aria-label={`Promo ${i + 1} code`} value={p.code} placeholder="RAMADAN15" onChange={(e) => setP(i, { code: e.target.value.toUpperCase().replace(/\s/g, '') })} />
                    </td>
                    <td>
                      <input className="input" aria-label={`Promo ${i + 1} percent`} inputMode="numeric" value={p.percent} onChange={(e) => setP(i, { percent: e.target.value })} />
                    </td>
                    <td>
                      <input className="input" aria-label={`Promo ${i + 1} minimum order`} inputMode="decimal" placeholder="none" value={p.minSubtotal} onChange={(e) => setP(i, { minSubtotal: e.target.value })} />
                    </td>
                    <td>
                      <input className="input" type="date" aria-label={`Promo ${i + 1} last day`} value={p.expiresAt} onChange={(e) => setP(i, { expiresAt: e.target.value })} />
                      {expired && <small className="field-error">Expired</small>}
                    </td>
                    <td>
                      <input
                        className="input"
                        aria-label={`Promo ${i + 1} description`}
                        value={p.label}
                        placeholder={`${p.percent || '10'}% off${p.minSubtotal ? ` orders over ${formatPrice((toCents(p.minSubtotal) || 0) as number)}` : ' your order'}`}
                        onChange={(e) => setP(i, { label: e.target.value })}
                      />
                    </td>
                    <td>
                      <Toggle on={p.active} onChange={(v) => setP(i, { active: v })} label={`${p.code || 'Promo'} active`} onText="On" offText="Off" />
                    </td>
                    <td>
                      <button type="button" className="a-icon" aria-label={`Remove ${p.code || `promo ${i + 1}`}`} onClick={() => setList(list.filter((_, j) => j !== i))}>
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <button
        type="button"
        className="a-btn a-btn--sm"
        style={{ justifySelf: 'start' }}
        onClick={() => setList([...list, { code: '', label: '', percent: '10', minSubtotal: '', expiresAt: '', active: true }])}
      >
        <Plus size={14} /> Add promo code
      </button>
      <SaveBar saving={saving} errors={errors} dirty={dirty || fresh} />
    </form>
  );
}
