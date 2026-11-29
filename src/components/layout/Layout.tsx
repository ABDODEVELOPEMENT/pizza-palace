import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Announcement, Header } from './Header';
import { Footer } from './Footer';
import { CartDrawer, OrderBar } from './CartDrawer';
import { RouteSkeleton } from '../ui';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    // Braces matter: newer browsers return a Promise from scrollTo, which React would treat as cleanup.
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

export function Layout() {
  const { pathname } = useLocation();
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <ScrollToTop />
      <Announcement />
      <Header />
      <main id="main">
        <Suspense fallback={<RouteSkeleton />}>
          <div className="page" key={pathname}>
            <Outlet />
          </div>
        </Suspense>
      </main>
      <Footer />
      <CartDrawer />
      <OrderBar />
    </>
  );
}
