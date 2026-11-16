import type { APIRoute } from 'astro';
import {
  buildSessionCookieHeader,
  checkLoginRateLimit,
  clearLoginFailures,
  createSessionToken,
  getClientIp,
  isHttpsRequest,
  isSameOriginRequest,
  recordLoginFailure,
  sanitizeNextPath,
  verifyCredentials,
} from '../../../lib/auth';
import { getAuthEnv, jsonError, jsonResponse } from '../../../lib/context';
import { loginSchema } from '../../../lib/validation';
import { handleApiError, parseJsonBody } from '../../../lib/api-helpers';

export const POST: APIRoute = async (context) => {
  if (!isSameOriginRequest(context.request)) {
    return jsonError('Cross-site request blocked', 403);
  }

  try {
    const contentType = context.request.headers.get('content-type') ?? '';
    const isForm =
      contentType.includes('application/x-www-form-urlencoded') ||
      contentType.includes('multipart/form-data');

    let rawInput: Record<string, unknown>;
    let nextPath = '/studio';

    if (isForm) {
      const contentLength = Number(context.request.headers.get('content-length') ?? '0');
      if (Number.isFinite(contentLength) && contentLength > 64 * 1024) {
        return jsonError('Request payload too large', 413);
      }
      const form = await context.request.formData();
      rawInput = {
        username: typeof form.get('username') === 'string' ? form.get('username') : undefined,
        password: typeof form.get('password') === 'string' ? form.get('password') : '',
      };
      const rawNext = form.get('next');
      if (typeof rawNext === 'string') {
        nextPath = sanitizeNextPath(rawNext, '/studio');
      }
    } else {
      const parsedBody = await parseJsonBody(context.request);
      if (!parsedBody.ok) return parsedBody.response;
      rawInput = (parsedBody.data ?? {}) as Record<string, unknown>;
      if (typeof rawInput.next === 'string') {
        nextPath = sanitizeNextPath(rawInput.next, '/studio');
      }
    }

    const clientIp = getClientIp(context.request);
    const rate = checkLoginRateLimit(clientIp);
    if (!rate.allowed) {
      if (isForm) {
        return new Response(null, {
          status: 303,
          headers: {
            Location: `/login?error=ratelimit&next=${encodeURIComponent(nextPath)}`,
            'Retry-After': String(rate.retryAfterSeconds),
          },
        });
      }
      return jsonResponse(
        { ok: false, error: 'Too many sign-in attempts. Try again later.' },
        429,
        { 'Retry-After': String(rate.retryAfterSeconds) },
      );
    }

    const parsedInput = loginSchema.safeParse(rawInput);
    if (!parsedInput.success) {
      if (isForm) {
        return context.redirect(
          `/login?error=invalid&next=${encodeURIComponent(nextPath)}`,
          303,
        );
      }
      return handleApiError(parsedInput.error);
    }
    const input = parsedInput.data;
    const env = getAuthEnv(context.locals);
    const check = await verifyCredentials(input.username, input.password, env);

    if (!check.configured) {
      return jsonError('Studio authentication is not configured on the server.', 503);
    }

    if (!check.ok) {
      recordLoginFailure(clientIp);
      if (isForm) {
        return context.redirect(
          `/login?error=invalid&next=${encodeURIComponent(nextPath)}`,
          303,
        );
      }
      return jsonError('Invalid credentials', 401);
    }

    clearLoginFailures(clientIp);
    const token = await createSessionToken(check.username, env.SESSION_SECRET as string);
    const isHttps = isHttpsRequest(context.request, context.url);
    const cookieHeader = buildSessionCookieHeader(token, { isHttps });

    if (isForm) {
      const sep = nextPath.includes('?') ? '&' : '?';
      return new Response(null, {
        status: 303,
        headers: {
          Location: `${nextPath}${sep}m=signed-in`,
          'Set-Cookie': cookieHeader,
          'Cache-Control': 'no-store',
        },
      });
    }

    return jsonResponse(
      { ok: true, username: check.username, redirectTo: nextPath },
      200,
      { 'Set-Cookie': cookieHeader },
    );
  } catch (err) {
    return handleApiError(err);
  }
};
