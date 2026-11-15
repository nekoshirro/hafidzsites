import type { APIRoute } from 'astro';
import { getRepository, jsonResponse } from '../../../lib/context';
import { songSchema } from '../../../lib/validation';
import { guardMutation, handleApiError, parseJsonBody } from '../../../lib/api-helpers';

export const GET: APIRoute = async ({ locals }) => {
  try {
    const repo = getRepository(locals);
    const songs = await repo.listSongs();
    return jsonResponse({ ok: true, songs });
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
    const input = songSchema.parse(parsed.data);
    const repo = getRepository(context.locals);
    const song = await repo.createSong(input);
    return jsonResponse({ ok: true, song }, 201);
  } catch (err) {
    return handleApiError(err);
  }
};
