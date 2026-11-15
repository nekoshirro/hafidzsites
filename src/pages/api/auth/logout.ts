import type { APIRoute } from 'astro';
import { buildClearSessionCookieHeader, isSameOriginRequest } from '../../../lib/auth';
import { jsonError, jsonResponse } from '../../../lib/context';

export const POST: APIRoute = async (context) => {
  if (!isSameOriginRequest(context.request)) {
    return jsonError('Cross-site request blocked', 403);
  }

  const isHttps = context.url.protocol === 'https:';
  const clearCookie = buildClearSessionCookieHeader(isHttps);
  const accept = context.request.headers.get('accept') ?? '';
  const contentType = context.request.headers.get('content-type') ?? '';

  if (
    contentType.includes('application/x-www-form-urlencoded') ||
    (!accept.includes('application/json') && !contentType.includes('application/json'))
  ) {
    return new Response(null, {
      status: 303,
      headers: {
        Location: '/?m=signed-out',
        'Set-Cookie': clearCookie,
      },
    });
  }

  return jsonResponse({ ok: true }, 200, { 'Set-Cookie': clearCookie });
};
