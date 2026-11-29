import type { ElementType, ReactNode } from 'react';
import { ChevronRight, Minus, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn, formatPrice } from '@/lib/format';
import { useReveal } from '@/hooks';

/** The pizza-slice mark from the PizzaHub logo (square, transparent). */
export function LogoMark({ className = 'logo__mark' }: { className?: string }) {
  return <img className={className} src="/brand/icon-192.png" alt="" width={192} height={192} aria-hidden />;
}

/**
 * Full PizzaHub wordmark. `tone` picks the version made for the background:
 * "light" (ink lettering, for cream) or "dark" (white lettering, for charcoal).
 */
export function BrandLogo({ tone = 'light', className }: { tone?: 'light' | 'dark'; className?: string }) {
  return (
    <img
      className={cn('brand-logo', className)}
      src={tone === 'dark' ? '/brand/logo-dark-bg.webp' : '/brand/logo-light-bg.webp'}
      alt="PizzaHub"
      width={463}
      height={160}
      decoding="async"
    />
  );
}

export function Logo({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  return (
    <Link to="/" className="logo" aria-label="PizzaHub — home">
      <BrandLogo tone={tone} />
    </Link>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('eyebrow', className)}>{children}</span>;
}

export function Price({ cents, from }: { cents: number; from?: boolean }) {
  return (
    <span className="price">
      {from && <small>from</small>}
      {formatPrice(cents)}
    </span>
  );
}

export function Stepper({
  value,
  onChange,
  min = 1,
  max = 25,
  small,
  label = 'Quantity',
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  small?: boolean;
  label?: string;
}) {
  return (
    <div className={cn('stepper', small && 'stepper--sm')} role="group" aria-label={label}>
      <button type="button" aria-label="Decrease quantity" onClick={() => onChange(value - 1)} disabled={value <= min}>
        <Minus size={16} />
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label="Increase quantity" onClick={() => onChange(value + 1)} disabled={value >= max}>
        <Plus size={16} />
      </button>
    </div>
  );
}

/** Fades/lifts children in when scrolled into view (and lifts .img-reveal curtains inside). */
export function Reveal({
  as: Tag = 'div',
  className,
  delay = 0,
  children,
  ...rest
}: {
  as?: ElementType;
  className?: string;
  delay?: number;
  children: ReactNode;
  [key: string]: unknown;
}) {
  const ref = useReveal<HTMLElement>();
  return (
    <Tag
      ref={ref}
      className={cn('reveal', className)}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function Crumbs({ items }: { items: { to?: string; label: string }[] }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      {items.map((it, i) => (
        <span key={it.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          {i > 0 && <ChevronRight size={13} aria-hidden />}
          {it.to ? <Link to={it.to}>{it.label}</Link> : <span aria-current="page">{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

/** Editorial page header used by inner pages. */
export function PageHead({
  eyebrow,
  title,
  children,
  crumbs,
}: {
  eyebrow: string;
  title: ReactNode;
  children?: ReactNode;
  crumbs?: { to?: string; label: string }[];
}) {
  return (
    <header className="page-head">
      <div className="container">
        {crumbs && <Crumbs items={crumbs} />}
        <div className="page-head__inner" style={{ marginTop: crumbs ? 28 : 0 }}>
          <div>
            <Eyebrow>{eyebrow}</Eyebrow>
            <h1>{title}</h1>
          </div>
          {children && <div className="lede">{children}</div>}
        </div>
      </div>
    </header>
  );
}

export function Marquee({ items }: { items: string[] }) {
  const doubled = [...items, ...items];
  return (
    <div className="marquee" aria-hidden>
      <div className="marquee__track">
        {doubled.map((t, i) => (
          <span key={i}>{t}</span>
        ))}
      </div>
    </div>
  );
}

/** Circular rotating text badge — a quiet bit of motion in the hero. */
export function RotatingBadge({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="spin-badge" aria-hidden>
      <svg viewBox="0 0 120 120">
        <defs>
          <path id="badge-circle" d="M60,60 m-46,0 a46,46 0 1,1 92,0 a46,46 0 1,1 -92,0" />
        </defs>
        <text>
          <textPath href="#badge-circle">{text}</textPath>
        </text>
      </svg>
      <span>{children}</span>
    </div>
  );
}

export function RouteSkeleton() {
  return (
    <div className="container route-skeleton" aria-busy="true" aria-label="Loading page">
      <div className="skeleton" />
      <div className="route-skeleton__grid">
        {Array.from({ length: 4 }, (_, i) => (
          <div className="skeleton" key={i} />
        ))}
      </div>
    </div>
  );
}
