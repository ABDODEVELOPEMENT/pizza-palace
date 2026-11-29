import { useCallback, useEffect, useRef, useState } from 'react';

/** useState that persists to localStorage (SSR / private-mode safe). */
export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });

  // Persist synchronously in the setter (not in an effect, and not inside a state updater) so the
  // write happens even if the component unmounts right after, e.g. when navigating away.
  const ref = useRef(value);
  ref.current = value;
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const v = typeof next === 'function' ? (next as (p: T) => T)(ref.current) : next;
      ref.current = v;
      try {
        window.localStorage.setItem(key, JSON.stringify(v));
      } catch {
        /* storage full or unavailable — ignore */
      }
      setValue(v);
    },
    [key],
  );

  return [value, set] as const;
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · PizzaHub` : 'PizzaHub — Wood-fired pizza, New York';
  }, [title]);
}

/** Adds `is-visible` once the element scrolls into view — drives CSS reveal animations. */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      el.classList.add('is-visible');
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          el.classList.add('is-visible');
          io.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

/** Locks body scroll while a modal/drawer is open. */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [active]);
}

/** Calls handler on Escape. */
export function useEscape(handler: () => void, active = true) {
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && handler();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handler, active]);
}

/** Sets the document title and meta/OG description for the current route. */
export function useSeo(title: string, description?: string) {
  useDocumentTitle(title);
  useEffect(() => {
    if (!description) return;
    const set = (selector: string, attr: 'name' | 'property', key: string) => {
      let el = document.head.querySelector<HTMLMetaElement>(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.content = description;
    };
    set('meta[name="description"]', 'name', 'description');
    set('meta[property="og:description"]', 'property', 'og:description');
    const og = document.head.querySelector<HTMLMetaElement>('meta[property="og:title"]');
    if (og) og.content = document.title;
  }, [title, description]);
}
