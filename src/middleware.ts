import { defineMiddleware } from 'astro:middleware';
import { getSessionCookie, verifySessionToken } from './lib/auth';
import { getAuthEnv } from './lib/context';

export const onRequest = defineMiddleware(async (context, next) => {
  const env = getAuthEnv(context.locals);
  const token = getSessionCookie(context.request.headers.get('cookie'));
  const session = await verifySessionToken(token, env.SESSION_SECRET);

  context.locals.auth = session
    ? { isAuthenticated: true, username: session.sub }
    : { isAuthenticated: false, username: null };

  const pathname = context.url.pathname;
  if ((pathname === '/studio' || pathname.startsWith('/studio/')) && !context.locals.auth.isAuthenticated) {
    const nextParam = encodeURIComponent(pathname + context.url.search);
    return context.redirect(`/login?next=${nextParam}`, 302);
  }

  const response = await next();
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Frame-Options', 'DENY');

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});
