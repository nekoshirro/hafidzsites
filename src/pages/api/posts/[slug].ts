import type { APIRoute } from 'astro';
import { getRepository, jsonError, jsonResponse } from '../../../lib/context';
import { postUpdateSchema } from '../../../lib/validation';
import { guardMutation, handleApiError, isValidRouteParam, parseJsonBody } from '../../../lib/api-helpers';

export const GET: APIRoute = async ({ params, locals }) => {
  const slug = params.slug ?? '';
  if (!isValidRouteParam(slug, 100)) return jsonError('Slug is required', 400);

  try {
    const repo = getRepository(locals);
    const post = await repo.getPostBySlug(slug, {
      includeDrafts: Boolean(locals.auth?.isAuthenticated),
    });
    if (!post) return jsonError('Post not found', 404);
    return jsonResponse({ ok: true, post });
  } catch (err) {
    return handleApiError(err);
  }
};

export const PATCH: APIRoute = async (context) => {
  const denied = guardMutation(context);
  if (denied) return denied;

  const slug = context.params.slug ?? '';
  if (!isValidRouteParam(slug, 100)) return jsonError('Slug is required', 400);

  const parsed = await parseJsonBody(context.request);
  if (!parsed.ok) return parsed.response;

  try {
    const input = postUpdateSchema.parse(parsed.data);
    const repo = getRepository(context.locals);
    const updated = await repo.updatePost(slug, input);
    if (!updated) return jsonError('Post not found', 404);
    return jsonResponse({ ok: true, post: updated });
  } catch (err) {
    return handleApiError(err);
  }
};

export const DELETE: APIRoute = async (context) => {
  const denied = guardMutation(context);
  if (denied) return denied;

  const slug = context.params.slug ?? '';
  if (!isValidRouteParam(slug, 100)) return jsonError('Slug is required', 400);

  try {
    const repo = getRepository(context.locals);
    const deleted = await repo.deletePost(slug);
    if (!deleted) return jsonError('Post not found', 404);
    return jsonResponse({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
};
