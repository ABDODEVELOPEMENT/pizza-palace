/**
 * Menu item validation for the dashboard, and photo processing for uploads.
 */
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import type { CategoryId, Product, ProductTag } from '@/types';
import { CATEGORIES } from '@/data/menu';

const TAGS: ProductTag[] = ['popular', 'veggie', 'meat', 'new'];
const BADGES = ['Popular', "Chef's Choice", 'New'] as const;

export const slugify = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'item';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export type ProductInputResult = { ok: true; product: Product } | { ok: false; errors: Record<string, string> };

/**
 * Builds a menu item from dashboard input. `existing` keeps fields the form doesn't edit
 * (photo gallery, long description, calories) when updating.
 */
export function buildProduct(body: Record<string, unknown>, existing?: Product): ProductInputResult {
  const errors: Record<string, string> = {};

  const name = str(body.name, 60);
  if (name.length < 2) errors.name = 'Give the item a name (2–60 characters).';

  const description = str(body.description, 300);
  if (description.length < 10) errors.description = 'Add a short description (at least 10 characters).';

  const category = body.category as CategoryId;
  if (!CATEGORIES.some((c) => c.id === category)) errors.category = 'Choose a category.';

  const price = Number(body.price);
  if (!Number.isInteger(price) || price < 100 || price > 100000) errors.price = 'Price must be between 1 DH and 1,000 DH.';

  const image = str(body.image, 300);
  if (!/^\/(uploads|images)\/[\w./-]+\.(webp|jpe?g|png)$/i.test(image)) errors.image = 'Add a photo.';

  const tags = Array.isArray(body.tags) ? (body.tags.filter((t) => TAGS.includes(t as ProductTag)) as ProductTag[]) : [];
  const badge = BADGES.find((b) => b === body.badge);
  const ingredients = Array.isArray(body.ingredients)
    ? body.ingredients.map((i) => str(i, 60)).filter(Boolean).slice(0, 15)
    : [];
  const customizable = body.customizable === true;

  if (Object.keys(errors).length) return { ok: false, errors };

  // A new photo replaces any built-in art-directed photo set.
  const keepPhotos = existing && existing.image === image;

  return {
    ok: true,
    product: {
      ...(keepPhotos ? existing : {}),
      id: existing?.id ?? 'm' + randomBytes(5).toString('hex'),
      slug: existing?.slug ?? slugify(name),
      name,
      category,
      price,
      description,
      longDescription: keepPhotos && existing?.description === description ? existing.longDescription : undefined,
      image,
      tags: [...new Set(tags)],
      ...(badge ? { badge } : { badge: undefined }),
      ingredients,
      customizable,
      ...(keepPhotos ? {} : { photo: undefined, photos: undefined, gallery: undefined }),
    },
  };
}

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

/**
 * Normalises an uploaded photo: decodes it (rejecting anything that isn't a real image), strips
 * metadata, center-crops to the 4:5 card shape and saves a 1200px WebP. Returns the public URL.
 */
export async function saveUpload(buf: Buffer, contentType: string | undefined, dir: string): Promise<string> {
  if (!contentType || !ALLOWED_TYPES.has(contentType.split(';')[0]!.trim())) throw new Error('Use a JPG, PNG or WebP image.');
  if (buf.length === 0) throw new Error('The file is empty.');
  mkdirSync(dir, { recursive: true });
  const name = `${Date.now().toString(36)}-${randomBytes(4).toString('hex')}.webp`;
  try {
    await sharp(buf, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(1200, 1500, { fit: 'cover', position: 'attention' })
      .webp({ quality: 82 })
      .toFile(join(dir, name));
  } catch {
    throw new Error('That file could not be read as an image.');
  }
  return `/uploads/${name}`;
}
