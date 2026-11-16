import type { APIRoute } from 'astro';
import { getMediaBucket } from '../../lib/context';

const SAFE_SERVE_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export const GET: APIRoute = async ({ params, locals, request }) => {
  const key = params.key;
  if (
    !key ||
    key.includes('..') ||
    key.includes('\\') ||
    key.startsWith('/') ||
    !/^[a-zA-Z0-9/_.-]+$/.test(key)
  ) {
    return new Response('Not found', { status: 404 });
  }

  const bucket = getMediaBucket(locals);
  if (!bucket) {
    return new Response('Not found', { status: 404 });
  }

  const obj = await bucket.get(key);
  if (!obj || !obj.body) {
    return new Response('Not found', { status: 404 });
  }

  const headers = new Headers();
  const rawType = obj.httpMetadata?.contentType ?? '';
  headers.set(
    'Content-Type',
    SAFE_SERVE_IMAGE_TYPES.has(rawType) ? rawType : 'application/octet-stream',
  );
  headers.set('etag', obj.httpEtag);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  headers.set('Content-Security-Policy', "default-src 'none'; sandbox");
  headers.set(
    'Cache-Control',
    obj.httpMetadata?.cacheControl ?? 'public, max-age=31536000, immutable',
  );

  const ifNoneMatch = request?.headers?.get('if-none-match');
  if (ifNoneMatch && obj.httpEtag && ifNoneMatch === obj.httpEtag) {
    return new Response(null, { status: 304, headers });
  }

  return new Response(obj.body as unknown as BodyInit, { headers });
};
