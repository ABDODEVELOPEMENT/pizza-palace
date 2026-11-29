import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { BRAND, CONCEPT_NOTE, LOCATIONS, NAV } from '@/data/site';
import { useToast } from '@/context/ToastContext';
import { SOCIALS } from '../SocialIcons';
import { Logo } from '../ui';

export function Footer() {
  const { notify } = useToast();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const subscribe = (e: FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setError('Please enter a valid email.');
    setError('');
    setEmail('');
    // No mailing-list backend is connected, so we only confirm what actually happened.
    notify('Thanks — newsletter sign-up is not connected in this demo.');
  };

  return (
    <footer className="footer on-ink">
      <div className="container">
        <div className="footer__cta">
          <h2>
            Hungry? The oven is <em style={{ color: 'var(--tomato)' }}>already hot.</em>
          </h2>
          <Link to="/menu" className="btn btn--primary btn--lg">
            Order Now <ArrowRight size={18} className="arrow" />
          </Link>
        </div>

        <div className="footer__grid">
          <div style={{ display: 'grid', gap: 20, alignContent: 'start' }}>
            <Logo tone="dark" />
            <p style={{ color: 'var(--stone)', fontSize: 'var(--fs-sm)', maxWidth: 300 }}>
              Slow-fermented dough, San Marzano tomatoes and a wood-fired oven. Three kitchens across New York.
            </p>
            <div className="socials">
              {SOCIALS.map(({ label, href, Icon }) => (
                <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={`${label} (opens in a new tab)`}>
                  <Icon size={17} />
                </a>
              ))}
            </div>
          </div>

          <div>
            <h3>Explore</h3>
            <ul className="footer__list">
              {[{ to: '/', label: 'Home' }, ...NAV].map((l) => (
                <li key={l.to}>
                  <Link to={l.to}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3>Kitchens</h3>
            <ul className="footer__list">
              {LOCATIONS.map((l) => (
                <li key={l.id}>
                  <Link to={`/locations?store=${l.id}`}>{l.name.replace('PizzaHub - ', '')}</Link>
                </li>
              ))}
              <li>
                <a href={BRAND.phoneHref}>{BRAND.phone}</a>
              </li>
              <li>
                <a href={`mailto:${BRAND.email}`}>{BRAND.email}</a>
              </li>
            </ul>
          </div>

          <div>
            <h3>Hours</h3>
            <ul className="footer__list footer__hours">
              {BRAND.hours.map((h) => (
                <li key={h.days}>
                  <div>
                    <span>{h.days}</span>
                    <span className="num">{h.time.replace(/:00/g, '')}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3>Newsletter</h3>
            <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--stone)', marginBottom: 12 }}>
              New pizzas and seasonal specials, once a month.
            </p>
            <form className="newsletter" onSubmit={subscribe} noValidate>
              <label htmlFor="nl-email" className="sr-only">
                Email address
              </label>
              <input
                id="nl-email"
                type="email"
                placeholder="Email address"
                autoComplete="email"
                value={email}
                aria-invalid={!!error}
                aria-describedby={error ? 'nl-error' : undefined}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
              />
              <button type="submit" aria-label="Subscribe">
                <ArrowRight size={18} />
              </button>
            </form>
            {error && (
              <p id="nl-error" style={{ color: '#f0a397', fontSize: 'var(--fs-sm)', marginTop: 8 }}>
                {error}
              </p>
            )}
          </div>
        </div>

        <div className="footer__wordmark" aria-hidden>
          Pizza<em>Hub</em>
        </div>

        <div className="footer__bottom">
          <span>© {new Date().getFullYear()} PizzaHub</span>
          <span>{CONCEPT_NOTE}</span>
        </div>
      </div>
    </footer>
  );
}
