import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu as MenuIcon, ShoppingBag, X } from 'lucide-react';
import { NAV } from '@/data/site';
import { formatPrice } from '@/lib/format';
import { telHref } from '@/lib/settings';
import { useCart } from '@/context/CartContext';
import { useSettings } from '@/context/SettingsContext';
import { useEscape, useScrollLock } from '@/hooks';
import { cn } from '@/lib/format';
import { Logo } from '../ui';

export function Announcement() {
  const { delivery, status, contact } = useSettings();
  return (
    <div className="announce">
      <div className="container announce__inner">
        <span>
          {delivery.enabled && delivery.freeThreshold !== null
            ? `Free delivery on orders over ${formatPrice(delivery.freeThreshold)}`
            : delivery.enabled
              ? `Delivery in about ${delivery.etaMinutes} minutes`
              : 'Pickup only today'}
        </span>
        <span>
          {status.label} · <a href={telHref(contact.phone)}>{contact.phone}</a>
        </span>
      </div>
    </div>
  );
}

export function Header() {
  const { totals, openDrawer } = useCart();
  const { contact, branches } = useSettings();
  const main = branches[0];
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useScrollLock(open);
  useEscape(() => setOpen(false), open);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <header className={cn('header', scrolled && 'is-scrolled', open && 'is-menu-open')}>
        <div className="container header__inner">
          <Logo tone={open ? 'dark' : 'light'} />
          <nav className="nav" aria-label="Primary">
            {NAV.map((l) => (
              <NavLink key={l.to} to={l.to}>
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="header__actions">
            <button type="button" className="icon-btn" onClick={openDrawer} aria-label={`Your order, ${totals.count} items`}>
              <ShoppingBag size={18} />
              {totals.count > 0 && (
                <span key={totals.count} className="cart-count">
                  {totals.count}
                </span>
              )}
            </button>
            <Link to="/menu" className="btn btn--primary btn--sm header__order">
              Order Now
            </Link>
            <button
              type="button"
              className="icon-btn burger"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls="menu-sheet"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X size={18} /> : <MenuIcon size={18} />}
            </button>
          </div>
        </div>
      </header>

      <div id="menu-sheet" className={cn('menu-sheet', open && 'is-open')} aria-hidden={!open}>
        <nav aria-label="Mobile">
          {[{ to: '/', label: 'Home' }, ...NAV].map((l, i) => (
            <NavLink key={l.to} to={l.to} end={l.to === '/'} style={{ transitionDelay: `${120 + i * 50}ms` }} tabIndex={open ? 0 : -1}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <Link to="/menu" className="btn btn--primary btn--lg" tabIndex={open ? 0 : -1}>
          Order Now
        </Link>
        <div className="menu-sheet__foot">
          {main && (
            <span>
              {main.street}, {main.city}
            </span>
          )}
          <a href={telHref(contact.phone)}>{contact.phone}</a>
        </div>
      </div>
    </>
  );
}
