import type { APIContext } from 'astro';
import { ZodError } from 'zod';
import { isSameOriginRequest } from './auth';
import { jsonError } from './context';
import { ConflictError } from './repository';

export function guardMutation(context: APIContext, options?: { requireAuth?: boolean }): Response | null {
  if (!isSameOriginRequest(context.request)) {
    return jsonError('Cross-site request blocked', 403);
  }
  const requireAuth = options?.requireAuth ?? true;
  if (requireAuth && !context.locals.auth?.isAuthenticated) {
    return jsonError('Authentication required', 401);
  }
  return null;
}

export async function parseJsonBody(request: Request): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  try {
    const data = await request.json();
    return { ok: true, data };
  } catch {
    return { ok: false, response: jsonError('Invalid JSON request body', 400) };
  }
}

export function handleApiError(err: unknown): Response {
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    const field = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return jsonError(`${field}${issue?.message ?? 'Validation failed'}`, 400);
  }
  if (err instanceof ConflictError) {
    return jsonError(err.message, 409);
  }
  console.error('Unhandled API error:', err);
  return jsonError('Internal server error', 500);
}
