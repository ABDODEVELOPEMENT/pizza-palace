const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Formats an amount in centimes as Moroccan dirhams: "75 DH", "75.50 DH". */
export const formatPrice = (centimes: number) =>
  `${(centimes % 100 === 0 ? whole : decimal).format(centimes / 100)} DH`;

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
