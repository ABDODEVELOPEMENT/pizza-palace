import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2, Lock } from 'lucide-react';
import { BrandLogo } from '@/components/ui';
import { api } from './api';
import './admin.css';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/admin';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = 'Sign in · PizzaHub dashboard';
    // Already signed in? Skip the form.
    api('/admin/me')
      .then(() => navigate(from.startsWith('/admin') ? from : '/admin', { replace: true }))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return setError('Enter your email and password.');
    setBusy(true);
    setError('');
    try {
      await api('/admin/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      navigate(from.startsWith('/admin') && from !== '/admin/login' ? from : '/admin', { replace: true });
    } catch (err) {
      setError((err as Error).message);
      setPassword('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <div className="login__art" aria-hidden>
        <img src="/images/new/pizza-chef-oven-1600.webp" alt="" />
      </div>
      <main className="login__panel">
        <Link to="/" className="login__back">
          <ArrowLeft size={16} /> Back to website
        </Link>
        <form className="login__form" onSubmit={submit} noValidate>
          <BrandLogo className="login__logo" />
          <h1>Kitchen dashboard</h1>
          <p className="muted">Sign in to manage orders, customers and the menu.</p>

          {error && (
            <div className="notice notice--error" role="alert">
              <AlertCircle size={18} aria-hidden />
              <span>{error}</span>
            </div>
          )}

          <div className="field">
            <label className="label" htmlFor="login-email">
              Email
            </label>
            <input
              id="login-email"
              className="input"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="login-password">
              Password
            </label>
            <input
              id="login-password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn--dark btn--lg btn--block" disabled={busy}>
            {busy ? <Loader2 size={18} className="spin" /> : <Lock size={16} />} Sign in
          </button>
          <p className="hint">Your session lasts 12 hours on this device.</p>
        </form>
      </main>
    </div>
  );
}
