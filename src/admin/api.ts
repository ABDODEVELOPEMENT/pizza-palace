import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { OrderStatus, Product } from '@/types';
import type { OrderRow } from '../../server/db';
import type { Stats } from '../../server/stats';

export type { OrderRow, Stats };

export interface Customer {
  email: string;
  name: string;
  phone: string;
  orders: number;
  spent: number;
  lastOrder: string;
  firstOrder: string;
}

export type AdminProduct = Product & { available: boolean };

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    /** Field-level messages from the server, keyed by field name. */
    public errors?: Record<string, string>,
  ) {
    super(message);
  }
}

/** JSON fetch against the API. Cookies are same-origin, so no token handling in JS. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(init.headers ?? {}) },
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is it running?', 0);
  }
  const body = (await res.json().catch(() => ({}))) as { message?: string; errors?: unknown };
  if (!res.ok)
    throw new ApiError(
      body.message ?? `Request failed (${res.status})`,
      res.status,
      Array.isArray(body.errors)
        ? Object.fromEntries((body.errors as string[]).map((e, i) => [String(i), e]))
        : body.errors
          ? (body.errors as Record<string, string>)
          : undefined,
    );
  return body as T;
}

export const setOrderStatus = (id: string, status: OrderStatus) =>
  api<OrderRow>(`/admin/orders/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status }) });

/**
 * Loads `path`, optionally re-polling every `pollMs`. A 401 sends the admin back to the login page.
 * Polling pauses while the tab is hidden.
 */
export function useApi<T>(path: string | null, pollMs?: number) {
  const navigate = useNavigate();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const pathRef = useRef(path);
  pathRef.current = path;

  const load = useCallback(
    async (quiet = false) => {
      if (!pathRef.current) return;
      if (!quiet) setLoading(true);
      try {
        const d = await api<T>(pathRef.current);
        setData(d);
        setError(null);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          navigate('/admin/login', { replace: true, state: { from: window.location.pathname } });
          return;
        }
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [navigate],
  );

  useEffect(() => {
    void load();
  }, [path, load]);

  useEffect(() => {
    if (!pollMs) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true);
    }, pollMs);
    return () => window.clearInterval(t);
  }, [pollMs, load]);

  return { data, error, loading, reload: load, setData };
}

/** Uploads a photo file; the server crops it to the 4:5 card shape and returns its URL. */
export async function uploadImage(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new ApiError('Use a JPG, PNG or WebP image.', 415);
  if (file.size > 8 * 1024 * 1024) throw new ApiError('The photo is larger than 8 MB.', 413);
  let res: Response;
  try {
    res = await fetch('/api/admin/uploads', { method: 'POST', headers: { 'Content-Type': file.type }, body: file, credentials: 'same-origin' });
  } catch {
    throw new ApiError('Cannot reach the server. Is it running?', 0);
  }
  const body = (await res.json().catch(() => ({}))) as { url?: string; message?: string };
  if (!res.ok || !body.url) throw new ApiError(body.message ?? 'Upload failed.', res.status);
  return body.url;
}
