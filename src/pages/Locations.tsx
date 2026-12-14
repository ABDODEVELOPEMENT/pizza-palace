import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useSeo } from '@/hooks';
import { cn, formatPrice } from '@/lib/format';
import { directionsUrl, hoursSummary, mapEmbed, telHref } from '@/lib/settings';
import { useSettings } from '@/context/SettingsContext';
import { Eyebrow, PageHead, Reveal } from '@/components/ui';
import { Photo } from '@/components/Photo';
import { mediaSrc } from '@/data/media';

const short = (name: string) => name.replace('PizzaHub - ', '');
const COUNT = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

export default function Locations() {
  const { branches, hours, delivery, status } = useSettings();
  useSeo('Locations', 'Find PizzaHub — addresses, opening hours, directions and the neighbourhoods we deliver to.');
  const [params, setParams] = useSearchParams();
  const selected = branches.find((l) => l.id === params.get('store')) ?? branches[0];
  const select = (id: string) => setParams({ store: id }, { replace: true });
  const zones = delivery.enabled ? delivery.zones : [];

  return (
    <>
      <PageHead
        eyebrow="Locations"
        title={branches.length === 1 ? <>Find <em>us.</em></> : <>{COUNT[branches.length] ?? branches.length} <em>kitchens.</em></>}
      >
        {branches.length > 1 ? 'Each kitchen bakes for the neighbourhood around it. Pick one to see it on the map.' : 'Come by, or let us bring the pizza to you.'}
      </PageHead>

      <div className="container section locations" style={{ paddingTop: 48 }}>
        <ul className="store-list" aria-label="Our locations">
          {branches.map((l, i) => {
            const active = l.id === selected?.id;
            return (
              <li key={l.id}>
                <button type="button" className={cn('store', active && 'is-active')} aria-pressed={active} onClick={() => select(l.id)}>
                  <img src={l.image ?? mediaSrc('store-manhattan')} alt="" loading="lazy" />
                  <span className="store__body">
                    <span className="store__name">
                      {short(l.name)}
                      {i === 0 && branches.length > 1 && <span className="tag tag--tomato">Main</span>}
                    </span>
                    <span className="muted">
                      {l.street}
                      {l.city ? `, ${l.city}` : ''}
                    </span>
                    {l.phone && <span className="muted">{l.phone}</span>}
                  </span>
                </button>
                <a className="link store__dir" href={directionsUrl(l)} target="_blank" rel="noreferrer">
                  Directions <ArrowUpRight size={14} />
                </a>
              </li>
            );
          })}
        </ul>

        {selected && (
          <div className="map">
            <iframe key={selected.id} title={`Map showing ${selected.name}`} src={mapEmbed(selected.lat, selected.lng)} loading="lazy" />
            <div className="map__label">
              <strong>{short(selected.name)}</strong>
              <span>{selected.street}</span>
            </div>
          </div>
        )}
      </div>

      <section className="on-cream section">
        <div className="container loc-info">
          <div>
            <h2 className="display" style={{ fontSize: 'var(--fs-2xl)' }}>
              Opening <em>hours</em>
            </h2>
            <dl className="hours">
              {hoursSummary(hours).map((h) => (
                <div key={h.days}>
                  <dt>{h.days}</dt>
                  <dd className="num">{h.time}</dd>
                </div>
              ))}
            </dl>
            <p className="hint">
              {status.label}
              {branches.length > 1 ? ' · Same hours at every kitchen.' : ''}
            </p>
          </div>

          <div>
            <h2 className="display" style={{ fontSize: 'var(--fs-2xl)' }}>
              Where we <em>deliver</em>
            </h2>
            {zones.length ? (
              <>
                <dl className="hours">
                  {zones.map((z) => (
                    <div key={z.id}>
                      <dt>{z.name}</dt>
                      <dd className="num">
                        {z.fee ? formatPrice(z.fee) : 'Free'}
                        {z.minOrder ? ` · min. ${formatPrice(z.minOrder)}` : ''}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="hint">
                  {delivery.freeThreshold !== null ? `Free delivery on orders over ${formatPrice(delivery.freeThreshold)}. ` : ''}
                  About {delivery.etaMinutes} minutes. Not listed? Pickup is always available.
                </p>
              </>
            ) : (
              <p className="lede">Delivery is paused at the moment — order online and collect from the counter.</p>
            )}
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
            Hot to your <em>door.</em>
          </h2>
          <p className="lede">
            Order online, pick your neighbourhood and pay cash when it arrives. Prefer to collect? Choose pickup at checkout.
          </p>
          {selected?.phone && (
            <p className="muted">
              Questions about an order? Call <a href={telHref(selected.phone)}>{selected.phone}</a>.
            </p>
          )}
          <Link to="/menu" className="btn btn--primary btn--lg" style={{ justifySelf: 'start' }}>
            Start an order
          </Link>
        </div>
      </section>
    </>
  );
}
