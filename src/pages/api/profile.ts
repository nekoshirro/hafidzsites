import type { APIRoute } from 'astro';
import { getRepository, jsonResponse } from '../../lib/context';
import { profileUpdateSchema } from '../../lib/validation';
import { guardMutation, handleApiError, parseJsonBody } from '../../lib/api-helpers';

export const GET: APIRoute = async ({ locals }) => {
  try {
    const repo = getRepository(locals);
    const profile = await repo.getProfile();
    return jsonResponse({ ok: true, profile });
  } catch (err) {
    return handleApiError(err);
  }
};

export const PUT: APIRoute = async (context) => {
  const denied = guardMutation(context);
  if (denied) return denied;

  const parsed = await parseJsonBody(context.request);
  if (!parsed.ok) return parsed.response;

  try {
    const input = profileUpdateSchema.parse(parsed.data);
    const repo = getRepository(context.locals);
    const profile = await repo.updateProfile(input);
    return jsonResponse({ ok: true, profile });
  } catch (err) {
    return handleApiError(err);
  }
};
