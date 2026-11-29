const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** Formats an amount expressed in cents. */
export const formatPrice = (cents: number) => currency.format(cents / 100);

export const formatDate = (iso: string, opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) =>
  new Intl.DateTimeFormat('en-US', opts).format(new Date(`${iso}T12:00:00`));

/** Local YYYY-MM-DD for a Date (avoids UTC shift of toISOString). */
export const toISODate = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const cn = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' ');
