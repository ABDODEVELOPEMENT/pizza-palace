import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ExternalLink, LayoutDashboard, LogOut, Menu as MenuIcon, Pizza, ReceiptText, Settings, Users, X } from 'lucide-react';
import { BrandLogo } from '@/components/ui';
import { useToast } from '@/context/ToastContext';
import { cn } from '@/lib/format';
import { api, ApiError, useApi, type Stats } from './api';
import './admin.css';

const NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', label: 'Orders', icon: ReceiptText, end: false },
  { to: '/admin/customers', label: 'Customers', icon: Users, end: false },
  { to: '/admin/products', label: 'Menu', icon: Pizza, end: false },
  { to: '/admin/settings', label: 'Settings', icon: Settings, end: false },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { notify } = useToast();
  const [me, setMe] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  // Shared heartbeat: new-order alerts and the "active" badge in the sidebar.
  const { data: stats } = useApi<Stats>(me ? '/admin/stats' : null, 15_000);
  const lastReceived = useRef<number | null>(null);

  useEffect(() => {
    api<{ email: string }>('/admin/me')
      .then((r) => setMe(r.email))
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) navigate('/admin/login', { replace: true, state: { from: pathname } });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  const received = stats?.byStatus.received ?? 0;
  useEffect(() => {
    if (!stats) return;
    if (lastReceived.current !== null && received > lastReceived.current) {
      notify(`New order${received - lastReceived.current > 1 ? 's' : ''} waiting`);
    }
    lastReceived.current = received;
    document.title = `${received ? `(${received}) ` : ''}Dashboard · PizzaHub`;
  }, [stats, received, notify]);

  const logout = async () => {
    await api('/admin/logout', { method: 'POST' }).catch(() => undefined);
    navigate('/admin/login', { replace: true });
  };

  if (!me) {
    return (
      <div className="admin admin--boot" aria-busy="true">
        <div className="skeleton" style={{ width: 200, height: 24 }} />
      </div>
    );
  }

  return (
    <div className="admin">
      <aside className={cn('a-side', open && 'is-open')}>
        <div className="a-side__brand">
          <BrandLogo tone="dark" className="a-side__logo" />
          <small>Kitchen dashboard</small>
        </div>
        <nav className="a-nav" aria-label="Dashboard">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="a-nav__link">
              <Icon size={18} aria-hidden />
              <span>{label}</span>
              {to === '/admin/orders' && stats && stats.active > 0 && <span className="a-nav__badge num">{stats.active}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="a-side__foot">
          <Link to="/" className="a-nav__link" target="_blank" rel="noreferrer">
            <ExternalLink size={18} aria-hidden /> <span>View website</span>
          </Link>
          <button type="button" className="a-nav__link" onClick={logout}>
            <LogOut size={18} aria-hidden /> <span>Sign out</span>
          </button>
          <p className="a-side__me">{me}</p>
        </div>
      </aside>
      {open && <div className="a-scrim" onClick={() => setOpen(false)} aria-hidden />}

      <div className="a-main">
        <header className="a-top">
          <button type="button" className="a-icon a-top__burger" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen((v) => !v)}>
            {open ? <X size={18} /> : <MenuIcon size={18} />}
          </button>
          <span className="a-top__live">
            <span className="a-top__pulse" aria-hidden /> Live · refreshes every 15 s
          </span>
        </header>
        <main className="a-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
