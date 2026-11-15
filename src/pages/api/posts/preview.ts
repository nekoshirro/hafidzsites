import type { APIRoute } from 'astro';
import { jsonResponse } from '../../../lib/context';
import { renderMarkdown } from '../../../lib/markdown';
import { previewSchema } from '../../../lib/validation';
import { guardMutation, handleApiError, parseJsonBody } from '../../../lib/api-helpers';

export const POST: APIRoute = async (context) => {
  const denied = guardMutation(context);
  if (denied) return denied;

  const parsed = await parseJsonBody(context.request);
  if (!parsed.ok) return parsed.response;

  try {
    const { markdown } = previewSchema.parse(parsed.data);
    const html = renderMarkdown(markdown);
    return jsonResponse({ ok: true, html });
  } catch (err) {
    return handleApiError(err);
  }
};
