import type { APIRoute } from 'astro';
import { getViewsStorageKind, jsonResponse } from '../../lib/context';

export const GET: APIRoute = async ({ locals }) => {
  const hasDb = Boolean(locals.runtime?.env?.DB);
  const hasMedia = Boolean(locals.runtime?.env?.MEDIA);
  return jsonResponse({
    ok: true,
    storage: hasDb ? 'd1' : 'memory',
    media: hasMedia ? 'r2' : 'url-only',
    views: getViewsStorageKind(locals),
  });
};
