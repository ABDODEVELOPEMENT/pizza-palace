import { Link } from 'react-router-dom';
import { useSeo } from '@/hooks';
import { Eyebrow } from '@/components/ui';

/** Shown at /admin in the public demo build, which has no server behind it. */
export default function AdminUnavailable() {
  useSeo('Kitchen dashboard');
  return (
    <section className="container not-found">
      <Eyebrow>Public demo</Eyebrow>
      <h1 className="display">
        The kitchen dashboard <em>isn&apos;t part of this demo.</em>
      </h1>
      <p className="lede">
        This version of the site has no server, so there are no real orders to manage. The dashboard runs on the full
        version with its own server and database.
      </p>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Link to="/menu" className="btn btn--primary btn--lg">
          See the menu
        </Link>
        <Link to="/" className="btn btn--ghost btn--lg">
          Home
        </Link>
      </div>
    </section>
  );
}
