import { getRepository, getViewsKvConfig, type ViewsKvConfig } from './context';

const BOT_USER_AGENT_RE =
  /\b(?:googlebot|google-inspectiontool|googleother|adsbot-google|mediapartners-google|bingbot|yandexbot|baiduspider|duckduckbot|slurp|applebot|petalbot|amazonbot|facebookexternalhit|facebot|meta-externalagent|meta-externalfetcher|twitterbot|linkedinbot|slackbot|discordbot|telegrambot|whatsapp|pinterestbot|embedly|quora link preview|outbrain|vkshare|w3c_validator|ahrefsbot|semrushbot|mj12bot|dotbot|bytespider|gptbot|chatgpt-user|claudebot|claude-web|anthropic-ai|oai-searchbot|perplexitybot|ccbot|uptimerobot|pingdom|statuscake|gtmetrix|bingpreview|ia_archiver|vercelbot|vercel-screenshot)\b/i;

const KV_TIMEOUT_MS = 1500;
const lastKnownKvCounts = new Map<string, number>();

export interface PageViewCheckInput {
  method: string;
  pathname: string;
  status: number;
  noindex?: boolean;
  isEditor?: boolean;
  headers: Headers;
}

/**
 * Counts only public 200-level HTML GET requests, excluding prefetches, admin/auth routes, and crawlers.
 */
export function shouldCountPageView(input: PageViewCheckInput): boolean {
  if (input.method.toUpperCase() !== 'GET') return false;
  if (input.noindex || input.isEditor) return false;
  if (input.status < 200 || input.status >= 300) return false;

  const normalizedPath = input.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (
    normalizedPath === '/login' ||
    normalizedPath === '/404' ||
    normalizedPath === '/studio' ||
    normalizedPath.startsWith('/studio/') ||
    normalizedPath.startsWith('/api/') ||
    normalizedPath.startsWith('/media/')
  ) {
    return false;
  }

  for (const headerName of ['sec-purpose', 'purpose', 'x-purpose', 'x-moz']) {
    const val = input.headers.get(headerName)?.toLowerCase() ?? '';
    if (val.includes('prefetch') || val.includes('prerender') || val.includes('preview')) {
      return false;
    }
  }

  const ua = input.headers.get('user-agent') ?? '';
  if (ua && BOT_USER_AGENT_RE.test(ua)) {
    return false;
  }

  return true;
}

export function formatViewCount(count: number): string {
  const safe = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  return new Intl.NumberFormat('en-US').format(safe);
}

export function parseRedisCountResult(payload: unknown): number {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Invalid Redis REST payload');
  }
  const record = payload as { result?: unknown; error?: unknown };
  if (record.error) {
    throw new Error(String(record.error));
  }
  const { result } = record;
  if (result === null || result === undefined) {
    return 0;
  }
  if (typeof result === 'number' && Number.isFinite(result) && result >= 0) {
    return Math.floor(result);
  }
  if (typeof result === 'string' && /^\d+$/.test(result.trim())) {
    return Number(result.trim());
  }
  throw new Error('Unexpected Redis count value');
}

export async function executeKvCommand(
  config: ViewsKvConfig,
  command: readonly ['INCR' | 'GET', string],
  timeoutMs: number = KV_TIMEOUT_MS,
): Promise<number> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(config.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`KV REST HTTP ${res.status}`);
    }

    const payload: unknown = await res.json();
    return parseRedisCountResult(payload);
  } finally {
    clearTimeout(timer);
  }
}

export interface ResolveSiteViewsInput {
  locals: App.Locals;
  request: Request;
  pathname: string;
  status: number;
  noindex?: boolean;
  isEditor?: boolean;
}

/**
 * Increments and/or reads the cumulative site view counter using D1, external Redis REST KV, or memory fallback.
 */
export async function resolveSiteViews(input: ResolveSiteViewsInput): Promise<number | null> {
  if (input.isEditor || input.request.method.toUpperCase() === 'HEAD') {
    return null;
  }

  const shouldIncrement = shouldCountPageView({
    method: input.request.method,
    pathname: input.pathname,
    status: input.status,
    noindex: input.noindex,
    isEditor: input.isEditor,
    headers: input.request.headers,
  });

  if (input.locals.runtime?.env?.DB) {
    try {
      const repo = getRepository(input.locals);
      return shouldIncrement ? await repo.incrementTotalViews() : await repo.getTotalViews();
    } catch (err) {
      console.error('Failed to update D1 view counter:', err);
      return null;
    }
  }

  const kvConfig = getViewsKvConfig(input.locals);
  if (kvConfig) {
    const cacheKey = `${kvConfig.url}|${kvConfig.key}`;
    try {
      const count = await executeKvCommand(kvConfig, [shouldIncrement ? 'INCR' : 'GET', kvConfig.key]);
      const prev = lastKnownKvCounts.get(cacheKey) ?? 0;
      lastKnownKvCounts.set(cacheKey, Math.max(prev, count));
      return count;
    } catch (err) {
      console.error('Failed to update KV view counter:', err);
      return lastKnownKvCounts.get(cacheKey) ?? null;
    }
  }

  try {
    const repo = getRepository(input.locals);
    return shouldIncrement ? await repo.incrementTotalViews() : await repo.getTotalViews();
  } catch (err) {
    console.error('Failed to update fallback view counter:', err);
    return null;
  }
}

export function resetViewsFallbackCache(): void {
  lastKnownKvCounts.clear();
}
