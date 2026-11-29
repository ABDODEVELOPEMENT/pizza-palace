import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowUpRight, CircleCheck } from 'lucide-react';
import { BRAND, directionsUrl, LOCATIONS, mapEmbed } from '@/data/site';
import { storeForZip } from '@/lib/checkout';
import { useSeo } from '@/hooks';
import { cn } from '@/lib/format';
import { Eyebrow, PageHead, Reveal } from '@/components/ui';
import { Photo } from '@/components/Photo';

export default function Locations() {
  useSeo('Locations', 'PizzaHub kitchens in Manhattan, Brooklyn and Queens — hours, directions and delivery areas.');
  const [params, setParams] = useSearchParams();
  const selected = LOCATIONS.find((l) => l.id === params.get('store')) ?? LOCATIONS[0]!;
  const [zip, setZip] = useState('');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const select = (id: string) => setParams({ store: id }, { replace: true });

  const checkZip = (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{5}$/.test(zip)) return setResult({ ok: false, text: 'Please enter a 5-digit ZIP code.' });
    const store = storeForZip(zip);
    setResult(
      store
        ? { ok: true, text: `Yes — our ${store.name.replace('PizzaHub - ', '')} kitchen delivers to ${zip}.` }
        : { ok: false, text: `We don't deliver to ${zip} yet. Pickup is always available.` },
    );
    if (store) select(store.id);
  };

  return (
    <>
      <PageHead eyebrow="Locations" title={<>Three <em>kitchens.</em></>}>
        Each kitchen bakes for the neighbourhood around it. Pick one to see it on the map.
      </PageHead>

      <div className="container section locations" style={{ paddingTop: 48 }}>
        <ul className="store-list" aria-label="Our locations">
          {LOCATIONS.map((l) => {
            const active = l.id === selected.id;
            return (
              <li key={l.id}>
                <button type="button" className={cn('store', active && 'is-active')} aria-pressed={active} onClick={() => select(l.id)}>
                  <img src={l.image} alt="" loading="lazy" />
                  <span className="store__body">
                    <span className="store__name">
                      {l.name.replace('PizzaHub - ', '')}
                      {l.main && <span className="tag tag--tomato">Flagship</span>}
                    </span>
                    <span className="muted">
                      {l.street}, {l.city}
                    </span>
                    <span className="muted">{l.phone}</span>
                  </span>
                </button>
                <a className="link store__dir" href={directionsUrl(l)} target="_blank" rel="noreferrer">
                  Directions <ArrowUpRight size={14} />
                </a>
              </li>
            );
          })}
        </ul>

        <div className="map">
          <iframe key={selected.id} title={`Map showing ${selected.name}`} src={mapEmbed(selected.lat, selected.lng)} loading="lazy" />
          <div className="map__label">
            <strong>{selected.name.replace('PizzaHub - ', '')}</strong>
            <span>{selected.street}</span>
          </div>
        </div>
      </div>

      <section className="on-cream section">
        <div className="container loc-info">
          <div>
            <h2 className="display" style={{ fontSize: 'var(--fs-2xl)' }}>
              Opening <em>hours</em>
            </h2>
            <dl className="hours">
              {BRAND.hours.map((h) => (
                <div key={h.days}>
                  <dt>{h.days}</dt>
                  <dd className="num">{h.time}</dd>
                </div>
              ))}
            </dl>
            <p className="hint">Same hours at all three kitchens.</p>
          </div>

          <div>
            <h2 className="display" style={{ fontSize: 'var(--fs-2xl)' }}>
              Do we <em>deliver to you?</em>
            </h2>
            <form className="zip" onSubmit={checkZip} noValidate>
              <label htmlFor="zip" className="label">
                Your ZIP code
              </label>
              <div className="promo-form">
                <input
                  id="zip"
                  className="input"
                  inputMode="numeric"
                  maxLength={5}
                  placeholder="10001"
                  value={zip}
                  aria-describedby={result ? 'zip-result' : undefined}
                  onChange={(e) => {
                    setZip(e.target.value.replace(/\D/g, ''));
                    setResult(null);
                  }}
                />
                <button type="submit" className="btn btn--dark">
                  Check
                </button>
              </div>
              {result && (
                <p id="zip-result" role="status" className={result.ok ? 'zip__ok' : 'field-error'}>
                  {result.ok ? <CircleCheck size={16} /> : <AlertCircle size={16} />} {result.text}
                </p>
              )}
            </form>
          </div>
        </div>
      </section>

      <section className="section container loc-delivery" aria-labelledby="loc-delivery-title">
        <Reveal className="loc-delivery__media img-reveal">
          <Photo name="pizza-delivery-door" sizes="(max-width: 960px) 100vw, 50vw" />
        </Reveal>
        <div style={{ display: 'grid', gap: 20 }}>
          <Eyebrow>Delivery &amp; takeaway</Eyebrow>
          <h2 id="loc-delivery-title" className="display">
            Every kitchen <em>delivers.</em>
          </h2>
          <p className="lede">
            Order online and we route your pizza to the nearest kitchen. Prefer to collect? Every location has a takeaway
            counter.
          </p>
          <Link to="/menu" className="btn btn--primary btn--lg" style={{ justifySelf: 'start' }}>
            Start an order
          </Link>
        </div>
      </section>
    </>
  );
}
