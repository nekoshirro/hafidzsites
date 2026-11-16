import { defineMiddleware } from 'astro:middleware';
import { getSessionCookie, isHttpsRequest, verifySessionToken } from './lib/auth';
import { getAuthEnv } from './lib/context';

function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function buildContentSecurityPolicy(nonce: string, isDev: boolean): string {
  const styleSrc = isDev
    ? "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com"
    : "style-src 'self' https://fonts.googleapis.com";
  const connectSrc = isDev ? "connect-src 'self' ws: wss:" : "connect-src 'self'";

  return [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    styleSrc,
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https:",
    "media-src 'self'",
    connectSrc,
  ].join('; ');
}

export const onRequest = defineMiddleware(async (context, next) => {
  // Mitigate GHSA-mr6q-rp88-fx84: reject external path-override parameter/header probes.
  if (
    context.url.searchParams.has('x_astro_path') ||
    context.request.headers.has('x-astro-path')
  ) {
    return new Response('Forbidden', { status: 403 });
  }

  const env = getAuthEnv(context.locals);
  const token = getSessionCookie(context.request.headers.get('cookie'));
  const session = await verifySessionToken(token, env.SESSION_SECRET);

  context.locals.auth = session
    ? { isAuthenticated: true, username: session.sub }
    : { isAuthenticated: false, username: null };

  const nonce = generateNonce();
  context.locals.cspNonce = nonce;

  const pathname = context.url.pathname;
  const lowerPath = pathname.toLowerCase();
  const isStudioRoute = lowerPath === '/studio' || lowerPath.startsWith('/studio/');
  const isLoginRoute = lowerPath === '/login';

  if (isStudioRoute && !context.locals.auth.isAuthenticated) {
    const nextParam = encodeURIComponent(pathname + context.url.search);
    return context.redirect(`/login?next=${nextParam}`, 302);
  }

  const response = await next();
  const headers = new Headers(response.headers);
  const contentType = headers.get('content-type') ?? '';
  const isHtml = contentType.includes('text/html');

  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Frame-Options', 'DENY');
  headers.set(
    'Permissions-Policy',
    'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
  );
  headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');

  if (isHttpsRequest(context.request, context.url)) {
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  if (isHtml) {
    headers.set('Content-Security-Policy', buildContentSecurityPolicy(nonce, import.meta.env.DEV));
    if (isStudioRoute || isLoginRoute || context.locals.auth.isAuthenticated) {
      headers.set('Cache-Control', 'private, no-store');
      headers.set('X-Robots-Tag', 'noindex, nofollow');
    } else if (response.status >= 400) {
      headers.set('Cache-Control', 'private, no-store');
      headers.set('X-Robots-Tag', 'noindex, nofollow');
    } else if (!headers.has('Cache-Control')) {
      headers.set('Cache-Control', 'private, no-cache');
    }
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});
