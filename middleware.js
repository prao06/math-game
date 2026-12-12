// Site password gate (Vercel Routing Middleware).
// Runs before every request: pages, files and /api/tutor.
// Set SITE_PASSWORD in Vercel to turn it on. If it is not set, the site is open.
// The browser shows its own sign-in box: any username, the password must match.
import { next } from '@vercel/functions';

export const config = { matcher: '/:path*' };

// Compare without stopping at the first different character,
// so response time does not leak how much of a guess was right.
function safeEqual(a, b) {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export function passwordFrom(header) {
  const [scheme, encoded] = (header || '').split(' ');
  if (!scheme || scheme.toLowerCase() !== 'basic' || !encoded) return null;
  try {
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    const decoded = new TextDecoder().decode(bytes);
    const i = decoded.indexOf(':');
    return i < 0 ? null : decoded.slice(i + 1);
  } catch {
    return null;
  }
}

export default function middleware(request) {
  const password = process.env.SITE_PASSWORD;
  if (!password) return next();
  const given = passwordFrom(request.headers.get('authorization'));
  if (given !== null && safeEqual(given, password)) return next();
  return new Response('Password required', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="Math Quest", charset="UTF-8"',
      'Cache-Control': 'no-store',
    },
  });
}
