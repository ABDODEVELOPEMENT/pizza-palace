/**
 * PizzaHub server: JSON API + the storefront, on a single port.
 *  - dev  (`npm run dev`):   Vite runs as middleware, so HMR keeps working.
 *  - prod (`npm start`):     serves the built `dist/` folder.
 */
import express from 'express';
import { join } from 'node:path';
import { ENV, ROOT_DIR } from './env';
import { openDb } from './db';
import { createAuth } from './auth';
import { createApp } from './app';

const store = openDb(ENV.dbPath);
const auth = createAuth({
  email: ENV.adminEmail,
  password: ENV.adminPassword,
  secret: ENV.sessionSecret,
  secure: ENV.production,
});
const uploadDir = join(ENV.dbPath, '..', 'uploads');
const app = createApp(store, auth, { uploadDir });
// Photos added from the dashboard. Names are random and content is re-encoded on upload.
app.use('/uploads', express.static(uploadDir, { maxAge: '30d', immutable: true, index: false }));

if (ENV.production) {
  const dist = join(ROOT_DIR, 'dist');
  app.use(express.static(dist, { index: false, maxAge: '7d' }));
  app.get('*', (_req, res) => res.sendFile(join(dist, 'index.html')));
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({ root: ROOT_DIR, server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
}

app.listen(ENV.port, () => {
  console.log(`\n  PizzaHub  ${ENV.production ? '(production)' : '(dev)'}`);
  console.log(`  Site    http://localhost:${ENV.port}`);
  console.log(`  Admin   http://localhost:${ENV.port}/admin\n`);
});
