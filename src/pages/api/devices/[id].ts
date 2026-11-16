import type { APIRoute } from 'astro';
import { getRepository, jsonError, jsonResponse } from '../../../lib/context';
import { deviceUpdateSchema } from '../../../lib/validation';
import { guardMutation, handleApiError, isValidRouteParam, parseJsonBody } from '../../../lib/api-helpers';

export const PATCH: APIRoute = async (context) => {
  const denied = guardMutation(context);
  if (denied) return denied;

  const id = context.params.id ?? '';
  if (!isValidRouteParam(id)) return jsonError('Device id is required', 400);

  const parsed = await parseJsonBody(context.request);
  if (!parsed.ok) return parsed.response;

  try {
    const input = deviceUpdateSchema.parse(parsed.data);
    const repo = getRepository(context.locals);
    const device = await repo.updateDevice(id, input);
    if (!device) return jsonError('Device not found', 404);
    return jsonResponse({ ok: true, device });
  } catch (err) {
    return handleApiError(err);
  }
};

export const DELETE: APIRoute = async (context) => {
  const denied = guardMutation(context);
  if (denied) return denied;

  const id = context.params.id ?? '';
  if (!isValidRouteParam(id)) return jsonError('Device id is required', 400);

  try {
    const repo = getRepository(context.locals);
    const deleted = await repo.deleteDevice(id);
    if (!deleted) return jsonError('Device not found', 404);
    return jsonResponse({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
};
