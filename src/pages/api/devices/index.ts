import type { APIRoute } from 'astro';
import { getRepository, jsonResponse } from '../../../lib/context';
import { deviceSchema } from '../../../lib/validation';
import { guardMutation, handleApiError, parseJsonBody } from '../../../lib/api-helpers';

export const GET: APIRoute = async ({ locals }) => {
  try {
    const repo = getRepository(locals);
    const devices = await repo.listDevices();
    return jsonResponse({ ok: true, devices });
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
    const input = deviceSchema.parse(parsed.data);
    const repo = getRepository(context.locals);
    const device = await repo.createDevice(input);
    return jsonResponse({ ok: true, device }, 201);
  } catch (err) {
    return handleApiError(err);
  }
};
