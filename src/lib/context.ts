import type { R2Bucket } from '@cloudflare/workers-types';
import type { AuthEnv } from './auth';
import {
  D1PortfolioRepository,
  MemoryPortfolioRepository,
  type PortfolioRepository,
} from './repository';

const fallbackMemoryRepo = new MemoryPortfolioRepository();

export interface ViewsKvConfig {
  url: string;
  token: string;
  key: string;
}

type StringEnvKey =
  | 'ADMIN_USERNAME'
  | 'ADMIN_PASSWORD'
  | 'SESSION_SECRET'
  | 'UPSTASH_REDIS_REST_URL'
  | 'UPSTASH_REDIS_REST_TOKEN'
  | 'KV_REST_API_URL'
  | 'KV_REST_API_TOKEN'
  | 'SITE_VIEWS_KEY';

function readEnvVar(locals: App.Locals, name: StringEnvKey): string | undefined {
  const runtimeVal = locals.runtime?.env?.[name];
  const nodeVal = typeof process !== 'undefined' ? process.env[name] : undefined;
  const raw = runtimeVal ?? nodeVal;
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function getAuthEnv(locals: App.Locals): AuthEnv {
  return {
    ADMIN_USERNAME: readEnvVar(locals, 'ADMIN_USERNAME'),
    ADMIN_PASSWORD: readEnvVar(locals, 'ADMIN_PASSWORD'),
    SESSION_SECRET: readEnvVar(locals, 'SESSION_SECRET'),
  };
}

export function getViewsKvConfig(locals: App.Locals): ViewsKvConfig | null {
  const upstashUrl = readEnvVar(locals, 'UPSTASH_REDIS_REST_URL');
  const upstashToken = readEnvVar(locals, 'UPSTASH_REDIS_REST_TOKEN');
  const kvUrl = readEnvVar(locals, 'KV_REST_API_URL');
  const kvToken = readEnvVar(locals, 'KV_REST_API_TOKEN');

  const rawUrl = upstashUrl && upstashToken ? upstashUrl : kvUrl && kvToken ? kvUrl : undefined;
  const rawToken =
    upstashUrl && upstashToken ? upstashToken : kvUrl && kvToken ? kvToken : undefined;
  if (!rawUrl || !rawToken) return null;

  const normalizedUrl = rawUrl.replace(/\/+$/, '');
  try {
    const parsed = new URL(normalizedUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
  } catch {
    return null;
  }

  const key = readEnvVar(locals, 'SITE_VIEWS_KEY') ?? 'portfolio:site:total_views';
  return { url: normalizedUrl, token: rawToken, key };
}

export function getViewsStorageKind(locals: App.Locals): 'd1' | 'kv' | 'memory' {
  if (locals.runtime?.env?.DB) return 'd1';
  if (getViewsKvConfig(locals)) return 'kv';
  return 'memory';
}

export function getRepository(locals: App.Locals): PortfolioRepository {
  const db = locals.runtime?.env?.DB;
  if (db) {
    return new D1PortfolioRepository(db);
  }
  return fallbackMemoryRepo;
}

export function getMediaBucket(locals: App.Locals): R2Bucket | undefined {
  return locals.runtime?.env?.MEDIA;
}

export function jsonResponse(body: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}

export function jsonError(message: string, status = 400): Response {
  return jsonResponse({ ok: false, error: message }, status);
}
