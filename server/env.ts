import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const SERVER_DIR = dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = join(SERVER_DIR, '..');

/** Minimal .env loader (KEY=value lines) so we don't need another dependency. */
function loadEnvFile(path: string) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && process.env[m[1]!] === undefined) process.env[m[1]!] = m[2]!.replace(/^["']|["']$/g, '');
  }
}

loadEnvFile(join(SERVER_DIR, '.env'));

function required(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`\n  Missing ${name}. Copy server/.env.example to server/.env and fill it in.\n`);
    process.exit(1);
  }
  return v;
}

export const ENV = {
  port: Number(process.env.PORT ?? 3028),
  production: process.argv.includes('--prod') || process.env.NODE_ENV === 'production',
  adminEmail: required('ADMIN_EMAIL').toLowerCase(),
  adminPassword: required('ADMIN_PASSWORD'),
  sessionSecret: required('SESSION_SECRET'),
  dbPath: process.env.DB_PATH ?? join(SERVER_DIR, 'data', 'pizza-palace.db'),
};

if (ENV.adminPassword.length < 12) {
  console.error('\n  ADMIN_PASSWORD must be at least 12 characters.\n');
  process.exit(1);
}
if (ENV.sessionSecret.length < 32) {
  console.error('\n  SESSION_SECRET must be at least 32 characters.\n');
  process.exit(1);
}
