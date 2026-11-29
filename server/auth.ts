import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * Admin sessions: a signed, expiring token in an httpOnly, SameSite=Strict cookie.
 * Stateless (no session table) — signing secret comes from SESSION_SECRET.
 */
export const COOKIE = 'pp_admin';
const TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export function createAuth(opts: { email: string; password: string; secret: string; secure: boolean }) {
  // Hash once at boot so the plain password is never compared directly.
  const salt = randomBytes(16);
  const expected = scryptSync(opts.password, salt, 64);

  const sign = (payload: string) => createHmac('sha256', opts.secret).update(payload).digest('base64url');

  const issue = (email: string) => {
    const payload = Buffer.from(JSON.stringify({ sub: email, exp: Date.now() + TTL_MS })).toString('base64url');
    return `${payload}.${sign(payload)}`;
  };

  const verify = (token: string | undefined): { sub: string; exp: number } | null => {
    if (!token) return null;
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return null;
    const a = Buffer.from(sig);
    const b = Buffer.from(sign(payload));
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    try {
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { sub: string; exp: number };
      return data.exp > Date.now() ? data : null;
    } catch {
      return null;
    }
  };

  const checkCredentials = (email: string, password: string) => {
    const emailOk = timingSafeEqual(
      Buffer.from(email.trim().toLowerCase().padEnd(256).slice(0, 256)),
      Buffer.from(opts.email.padEnd(256).slice(0, 256)),
    );
    const got = scryptSync(password, salt, 64);
    return timingSafeEqual(got, expected) && emailOk;
  };

  const readCookie = (req: Request) => {
    const header = req.headers.cookie ?? '';
    const match = header.split(/;\s*/).find((c) => c.startsWith(COOKIE + '='));
    return match ? decodeURIComponent(match.slice(COOKIE.length + 1)) : undefined;
  };

  const setCookie = (res: Response, token: string) =>
    res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: opts.secure, maxAge: TTL_MS, path: '/api' });

  const clearCookie = (res: Response) => res.clearCookie(COOKIE, { path: '/api' });

  const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
    const session = verify(readCookie(req));
    if (!session) return res.status(401).json({ message: 'Please sign in.' });
    res.locals.admin = session.sub;
    next();
  };

  return { issue, verify, checkCredentials, readCookie, setCookie, clearCookie, requireAdmin };
}

/** Very small in-memory rate limiter for the login route: N attempts per window per IP. */
export function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, { count: number; reset: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip ?? 'unknown';
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || entry.reset < now) {
      hits.set(key, { count: 1, reset: now + windowMs });
      return next();
    }
    entry.count++;
    if (entry.count > max) {
      res.setHeader('Retry-After', Math.ceil((entry.reset - now) / 1000));
      return res.status(429).json({ message: 'Too many attempts. Try again in a minute.' });
    }
    next();
  };
}
