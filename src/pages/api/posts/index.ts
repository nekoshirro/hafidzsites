import type { APIRoute } from 'astro';
import { getRepository, jsonResponse } from '../../../lib/context';
import { postCreateSchema } from '../../../lib/validation';
import { guardMutation, handleApiError, parseJsonBody } from '../../../lib/api-helpers';

export const GET: APIRoute = async ({ locals }) => {
  try {
    const repo = getRepository(locals);
    const posts = await repo.listPosts({
      includeDrafts: Boolean(locals.auth?.isAuthenticated),
    });
    return jsonResponse({ ok: true, posts });
  } catch (err) {
    return handleApiError(err);
  }
};

export const POST: APIRoute = async (context) => {
  const denied = guardMutation(context);
  if (denied) return denied;

  const parsed = await parseJsonBody(context.request);
  if (!parsed.ok) return parsed.response;

  try {
    const input = postCreateSchema.parse(parsed.data);
    const repo = getRepository(context.locals);
    const post = await repo.createPost(input);
    return jsonResponse({ ok: true, post }, 201);
  } catch (err) {
    return handleApiError(err);
  }
};
