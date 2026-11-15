import type { APIRoute } from 'astro';
import { getRepository, jsonResponse } from '../../../lib/context';
import { projectSchema } from '../../../lib/validation';
import { guardMutation, handleApiError, parseJsonBody } from '../../../lib/api-helpers';

export const GET: APIRoute = async ({ locals }) => {
  try {
    const repo = getRepository(locals);
    const projects = await repo.listProjects();
    return jsonResponse({ ok: true, projects });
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
    const input = projectSchema.parse(parsed.data);
    const repo = getRepository(context.locals);
    const project = await repo.createProject(input);
    return jsonResponse({ ok: true, project }, 201);
  } catch (err) {
    return handleApiError(err);
  }
};
