import { Link } from 'react-router-dom';
import { useSeo } from '@/hooks';
import { Eyebrow } from '@/components/ui';

export default function NotFound() {
  useSeo('Page not found');
  return (
    <section className="container not-found">
      <Eyebrow>Error 404</Eyebrow>
      <h1 className="display">
        This slice <em>went missing.</em>
      </h1>
      <p className="lede">The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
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
