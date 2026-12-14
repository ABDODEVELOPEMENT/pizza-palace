import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router-dom';
import { orderMode } from './lib/orderService';
import { Layout } from './components/layout/Layout';
import { ToastProvider } from './context/ToastContext';
import { CartProvider } from './context/CartContext';
import { MenuProvider } from './context/MenuContext';
import { SettingsProvider } from './context/SettingsContext';

// Route-level code splitting: each page ships as its own chunk.
const Home = lazy(() => import('./pages/Home'));
const Menu = lazy(() => import('./pages/Menu'));
const Product = lazy(() => import('./pages/Product'));
const Cart = lazy(() => import('./pages/Cart'));
const Checkout = lazy(() => import('./pages/Checkout'));
const OrderConfirmation = lazy(() => import('./pages/OrderConfirmation'));
const About = lazy(() => import('./pages/About'));
const Gallery = lazy(() => import('./pages/Gallery'));
const Locations = lazy(() => import('./pages/Locations'));
const Reviews = lazy(() => import('./pages/Reviews'));
const Contact = lazy(() => import('./pages/Contact'));
const NotFound = lazy(() => import('./pages/NotFound'));
const AdminUnavailable = lazy(() => import('./pages/AdminUnavailable'));

// Admin dashboard: its own chunks, never downloaded by regular visitors.
const AdminLayout = lazy(() => import('./admin/AdminLayout'));
const AdminLogin = lazy(() => import('./admin/Login'));
const AdminOverview = lazy(() => import('./admin/Overview'));
const AdminOrders = lazy(() => import('./admin/Orders'));
const AdminOrderDetail = lazy(() => import('./admin/OrderDetail'));
const AdminCustomers = lazy(() => import('./admin/Customers'));
const AdminProducts = lazy(() => import('./admin/Products'));
const AdminProductForm = lazy(() => import('./admin/ProductForm'));
const AdminSettings = lazy(() => import('./admin/Settings'));

const S = (el: ReactNode) => <Suspense fallback={<div className="skeleton" style={{ height: 200, margin: 32 }} />}>{el}</Suspense>;

// The dashboard needs the API server. The public demo build (no API) shows a notice at /admin instead.
const adminRoutes: RouteObject[] =
  orderMode === 'live'
    ? [
        { path: 'admin/login', element: S(<AdminLogin />) },
        {
          path: 'admin',
          element: S(<AdminLayout />),
          children: [
            { index: true, element: S(<AdminOverview />) },
            { path: 'orders', element: S(<AdminOrders />) },
            { path: 'orders/:id', element: S(<AdminOrderDetail />) },
            { path: 'customers', element: S(<AdminCustomers />) },
            { path: 'products', element: S(<AdminProducts />) },
            { path: 'products/new', element: S(<AdminProductForm key="new" />) },
            { path: 'products/:id', element: S(<AdminProductForm key="edit" />) },
            { path: 'settings', element: S(<AdminSettings />) },
          ],
        },
      ]
    : [];

const router = createBrowserRouter([
  ...adminRoutes,
  {
    element: <Layout />,
    children: [
      ...(orderMode === 'demo' ? [{ path: 'admin/*', element: <AdminUnavailable /> }] : []),
      { index: true, element: <Home /> },
      { path: 'menu', element: <Menu /> },
      { path: 'menu/:slug', element: <Product /> },
      { path: 'cart', element: <Cart /> },
      { path: 'checkout', element: <Checkout /> },
      { path: 'order/:id', element: <OrderConfirmation /> },
      { path: 'about', element: <About /> },
      { path: 'gallery', element: <Gallery /> },
      { path: 'locations', element: <Locations /> },
      { path: 'reviews', element: <Reviews /> },
      { path: 'contact', element: <Contact /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export function App() {
  return (
    <ToastProvider>
      <MenuProvider>
        <SettingsProvider>
          <CartProvider>
            <RouterProvider router={router} />
          </CartProvider>
        </SettingsProvider>
      </MenuProvider>
    </ToastProvider>
  );
}
