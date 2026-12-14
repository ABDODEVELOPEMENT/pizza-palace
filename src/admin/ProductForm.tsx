import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ImagePlus, Loader2, Trash2, X } from 'lucide-react';
import type { CategoryId, ProductTag } from '@/types';
import { CATEGORIES, SIZES } from '@/data/menu';
import { cn, formatPrice } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import { api, ApiError, uploadImage, useApi, type AdminProduct } from './api';
import { LoadError } from './ui';

type Badge = '' | 'Popular' | "Chef's Choice" | 'New';

interface FormState {
  name: string;
  category: CategoryId;
  price: string; // dollars, as typed
  description: string;
  ingredients: string; // comma-separated
  tags: ProductTag[];
  badge: Badge;
  customizable: boolean;
  image: string;
}

const EMPTY: FormState = {
  name: '',
  category: 'pizzas',
  price: '',
  description: '',
  ingredients: '',
  tags: [],
  badge: '',
  customizable: true,
  image: '',
};

const TAG_OPTIONS: { id: ProductTag; label: string }[] = [
  { id: 'veggie', label: 'Vegetarian' },
  { id: 'meat', label: 'Meat' },
  { id: 'popular', label: 'Popular' },
  { id: 'new', label: 'New' },
];

const toForm = (p: AdminProduct): FormState => ({
  name: p.name,
  category: p.category,
  price: (p.price / 100).toFixed(2),
  description: p.description,
  ingredients: p.ingredients.join(', '),
  tags: p.tags,
  badge: (p.badge ?? '') as Badge,
  customizable: !!p.customizable,
  image: p.image,
});

/** Parses "75", "75.50", "75,50" or "75 DH" into centimes. */
const toCents = (v: string) => {
  const n = Number(v.replace(/dh|mad|\s/gi, '').replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
};

export default function ProductForm() {
  const { id } = useParams();
  const editing = !!id;
  const navigate = useNavigate();
  const { notify } = useToast();
  const { data, error, reload } = useApi<AdminProduct>(editing ? `/admin/products/${encodeURIComponent(id)}` : null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (data) setForm(toForm(data));
  }, [data]);

  useEffect(() => {
    document.title = `${editing ? 'Edit item' : 'New item'} · PizzaHub dashboard`;
  }, [editing]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      set('image', await uploadImage(file));
    } catch (e) {
      setErrors((er) => ({ ...er, image: (e as Error).message }));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    void onFile(e.dataTransfer.files[0]);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const cents = toCents(form.price);
    const local: typeof errors = {};
    if (form.name.trim().length < 2) local.name = 'Give the item a name.';
    if (!Number.isFinite(cents) || cents < 100 || cents > 100000) local.price = 'Enter a price between 1 DH and 1,000 DH.';
    if (form.description.trim().length < 10) local.description = 'Add a short description (at least 10 characters).';
    if (!form.image) local.image = 'Add a photo.';
    setErrors(local);
    if (Object.keys(local).length) return;

    setSaving(true);
    const body = {
      name: form.name,
      category: form.category,
      price: cents,
      description: form.description,
      ingredients: form.ingredients.split(',').map((s) => s.trim()).filter(Boolean),
      tags: form.tags,
      badge: form.badge || undefined,
      customizable: form.category === 'pizzas' && form.customizable,
      image: form.image,
    };
    try {
      const saved = await api<AdminProduct>(editing ? `/admin/products/${encodeURIComponent(id)}` : '/admin/products', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(body),
      });
      notify(editing ? `${saved.name} updated` : `${saved.name} added to the menu`);
      navigate('/admin/products');
    } catch (err) {
      if (err instanceof ApiError && err.errors) setErrors(err.errors as typeof errors);
      notify((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!id) return;
    try {
      await api(`/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
      notify(`${form.name} removed from the menu`);
      navigate('/admin/products');
    } catch (e) {
      notify((e as Error).message);
    }
  };

  if (editing && error && !data) return <LoadError message={error} onRetry={() => reload()} />;
  if (editing && !data) return <div className="skeleton" style={{ height: 480 }} />;

  const cents = toCents(form.price);
  const err = (k: keyof FormState) =>
    errors[k] && (
      <span className="field-error" id={`pf-${k}-error`}>
        <AlertCircle size={14} aria-hidden /> {errors[k]}
      </span>
    );

  return (
    <>
      <Link to="/admin/products" className="a-back">
        <ArrowLeft size={15} /> Menu
      </Link>
      <div className="a-head">
        <div>
          <p className="a-head__eyebrow">Menu</p>
          <h1>{editing ? `Edit ${data?.name}` : 'Add a menu item'}</h1>
        </div>
        {editing && (
          <div className="a-head__actions">
            {confirmDelete ? (
              <span className="a-confirm" role="group" aria-label="Confirm delete">
                Remove from the menu?
                <button type="button" className="a-btn a-btn--danger a-btn--sm" onClick={remove}>
                  Yes, remove
                </button>
                <button type="button" className="a-btn a-btn--sm" onClick={() => setConfirmDelete(false)}>
                  Keep
                </button>
              </span>
            ) : (
              <button type="button" className="a-btn--ghost-danger" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={14} /> Remove item
              </button>
            )}
          </div>
        )}
      </div>

      <form className="pform" onSubmit={submit} noValidate>
        <div className="pform__main a-card">
          <div className="field">
            <label className="label" htmlFor="pf-name">
              Name
            </label>
            <input
              id="pf-name"
              className="input"
              maxLength={60}
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              aria-invalid={!!errors.name}
              placeholder="e.g. Spicy Diavola"
            />
            {err('name')}
          </div>

          <div className="pform__row">
            <div className="field">
              <label className="label" htmlFor="pf-category">
                Category
              </label>
              <select
                id="pf-category"
                className="select"
                value={form.category}
                onChange={(e) => set('category', e.target.value as CategoryId)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="pf-price">
                Price <small>{form.category === 'pizzas' ? 'medium size, in DH' : 'in DH'}</small>
              </label>
              <input
                id="pf-price"
                className="input"
                inputMode="decimal"
                value={form.price}
                onChange={(e) => set('price', e.target.value)}
                aria-invalid={!!errors.price}
                placeholder="75"
              />
              {err('price')}
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="pf-description">
              Description
            </label>
            <textarea
              id="pf-description"
              className="textarea"
              maxLength={300}
              rows={3}
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              aria-invalid={!!errors.description}
              placeholder="What's on it, in one or two sentences."
            />
            <span className="hint num">{form.description.length}/300</span>
            {err('description')}
          </div>

          <div className="field">
            <label className="label" htmlFor="pf-ingredients">
              Ingredients <small>separated by commas</small>
            </label>
            <input
              id="pf-ingredients"
              className="input"
              value={form.ingredients}
              onChange={(e) => set('ingredients', e.target.value)}
              placeholder="Tomato sauce, mozzarella, spicy salami, chili oil"
            />
          </div>

          <fieldset className="field">
            <legend className="label">Labels</legend>
            <div className="pform__chips">
              {TAG_OPTIONS.map((t) => {
                const on = form.tags.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={cn('chip', on && 'is-on')}
                    aria-pressed={on}
                    onClick={() => set('tags', on ? form.tags.filter((x) => x !== t.id) : [...form.tags, t.id])}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="pform__row">
            <div className="field">
              <label className="label" htmlFor="pf-badge">
                Badge on the photo <small>optional</small>
              </label>
              <select id="pf-badge" className="select" value={form.badge} onChange={(e) => set('badge', e.target.value as Badge)}>
                <option value="">None</option>
                <option value="Popular">Popular</option>
                <option value="Chef's Choice">Chef&apos;s Choice</option>
                <option value="New">New</option>
              </select>
            </div>
            {form.category === 'pizzas' && (
              <label className="check pform__check">
                <input type="checkbox" checked={form.customizable} onChange={(e) => set('customizable', e.target.checked)} />
                <span>
                  Guests choose size, crust and extra toppings
                  <small className="a-sub">Small {cents ? formatPrice(cents + SIZES[0]!.delta) : '—'} · Large {cents ? formatPrice(cents + SIZES[2]!.delta) : '—'}</small>
                </span>
              </label>
            )}
          </div>
        </div>

        <aside className="pform__side">
          <div className="a-card">
            <h2 className="pform__h">Photo</h2>
            <div
              className={cn('dropzone', dragOver && 'is-over', !!errors.image && 'is-error')}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
            >
              {form.image ? (
                <>
                  <img src={form.image} alt="Item photo preview" />
                  <button type="button" className="dropzone__clear" aria-label="Remove photo" onClick={() => set('image', '')}>
                    <X size={16} />
                  </button>
                </>
              ) : (
                <button type="button" className="dropzone__empty" onClick={() => fileRef.current?.click()} disabled={uploading}>
                  {uploading ? <Loader2 size={28} className="spin" /> : <ImagePlus size={28} />}
                  <strong>{uploading ? 'Uploading…' : 'Add a photo'}</strong>
                  <span>Drop a JPG, PNG or WebP here or click to choose. It's cropped to 4:5 automatically.</span>
                </button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => void onFile(e.target.files?.[0])}
            />
            {form.image && (
              <button type="button" className="a-btn a-btn--sm" style={{ marginTop: 10 }} onClick={() => fileRef.current?.click()} disabled={uploading}>
                {uploading ? <Loader2 size={14} className="spin" /> : <ImagePlus size={14} />} Replace photo
              </button>
            )}
            {err('image')}
          </div>

          <div className="a-card pform__preview" aria-label="Preview">
            <h2 className="pform__h">Preview on the menu</h2>
            <div className="pform__card">
              {form.image ? <img src={form.image} alt="" /> : <div className="pform__ph" />}
              {form.badge && <span className="tag tag--tomato">{form.badge}</span>}
              <strong>{form.name || 'Item name'}</strong>
              <span className="muted">{form.description || 'Description'}</span>
              <span className="price num">{Number.isFinite(cents) && cents > 0 ? formatPrice(cents) : '0 DH'}</span>
            </div>
          </div>

          <button type="submit" className="a-btn a-btn--primary pform__save" disabled={saving || uploading}>
            {saving && <Loader2 size={14} className="spin" />} {editing ? 'Save changes' : 'Add to menu'}
          </button>
        </aside>
      </form>
    </>
  );
}
