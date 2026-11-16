import type { APIContext } from 'astro';
import { ZodError } from 'zod';
import { isSameOriginRequest } from './auth';
import { jsonError } from './context';
import { ConflictError } from './repository';
import { hasControlChar } from './validation';

const MAX_JSON_BODY_BYTES = 256 * 1024;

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

async function readTextWithByteLimit(request: Request, maxBytes: number): Promise<string | null> {
  if (!request.body) {
    const rawText = await request.text();
    return new TextEncoder().encode(rawText).byteLength <= maxBytes ? rawText : null;
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          return null;
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(combined);
}

export async function parseJsonBody(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  const mediaType = contentType.split(';')[0]?.trim() ?? '';
  if (mediaType !== 'application/json' && !mediaType.endsWith('+json')) {
    return { ok: false, response: jsonError('Content-Type must be application/json', 415) };
  }

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_JSON_BODY_BYTES) {
      return { ok: false, response: jsonError('Request payload too large', 413) };
    }
  }

  try {
    const rawText = await readTextWithByteLimit(request, MAX_JSON_BODY_BYTES);
    if (rawText === null) {
      return { ok: false, response: jsonError('Request payload too large', 413) };
    }
    const data: unknown = JSON.parse(rawText);
    return { ok: true, data };
  } catch {
    return { ok: false, response: jsonError('Invalid JSON request body', 400) };
  }
}

export function isValidRouteParam(value: string, maxLength = 128): boolean {
  return value.length > 0 && value.length <= maxLength && !hasControlChar(value);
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
