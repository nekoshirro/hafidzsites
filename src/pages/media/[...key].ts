import type { APIRoute } from 'astro';
import { getMediaBucket } from '../../lib/context';

export const GET: APIRoute = async ({ params, locals }) => {
  const key = params.key;
  if (!key || key.includes('..') || key.includes('\\') || key.startsWith('/') || !/^[a-zA-Z0-9/_.-]+$/.test(key)) {
    return new Response('Not found', { status: 404 });
  }

  const bucket = getMediaBucket(locals);
  if (!bucket) {
    return new Response('Not found', { status: 404 });
  }

  const obj = await bucket.get(key);
  if (!obj) {
    return new Response('Not found', { status: 404 });
  }

  const headers = new Headers();
  if (obj.httpMetadata?.contentType) {
    headers.set('Content-Type', obj.httpMetadata.contentType);
  }
  headers.set('etag', obj.httpEtag);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set(
    'Cache-Control',
    obj.httpMetadata?.cacheControl ?? 'public, max-age=31536000, immutable',
  );

  return new Response(obj.body as unknown as BodyInit, { headers });
};
