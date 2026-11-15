import type { R2Bucket } from '@cloudflare/workers-types';
import type { AuthEnv } from './auth';
import {
  D1PortfolioRepository,
  MemoryPortfolioRepository,
  type PortfolioRepository,
} from './repository';

const fallbackMemoryRepo = new MemoryPortfolioRepository();

export function getAuthEnv(locals: App.Locals): AuthEnv {
  const runtimeEnv = locals.runtime?.env;
  const nodeEnv = typeof process !== 'undefined' ? process.env : undefined;
  return {
    ADMIN_USERNAME: runtimeEnv?.ADMIN_USERNAME ?? nodeEnv?.ADMIN_USERNAME,
    ADMIN_PASSWORD: runtimeEnv?.ADMIN_PASSWORD ?? nodeEnv?.ADMIN_PASSWORD,
    SESSION_SECRET: runtimeEnv?.SESSION_SECRET ?? nodeEnv?.SESSION_SECRET,
  };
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
