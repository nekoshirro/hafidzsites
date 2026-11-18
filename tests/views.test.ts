import { DatabaseSync } from 'node:sqlite';
import type { D1Database, D1PreparedStatement, D1Result } from '@cloudflare/workers-types';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getViewsKvConfig, getViewsStorageKind } from '../src/lib/context';
import {
  executeKvCommand,
  formatViewCount,
  parseRedisCountResult,
  resetViewsFallbackCache,
  resolveSiteViews,
  shouldCountPageView,
} from '../src/lib/views';

function makeSqliteD1(): D1Database {
  const sqlite = new DatabaseSync(':memory:');
  const makeStatement = (query: string, boundArgs: unknown[] = []): D1PreparedStatement => {
    const stmt = sqlite.prepare(query);
    return {
      bind(...values: unknown[]) {
        return makeStatement(query, values);
      },
      async first<T = unknown>() {
        const row = stmt.get(...(boundArgs as never[])) as Record<string, unknown> | undefined;
        return (row as T) ?? null;
      },
      async all<T = unknown>(): Promise<D1Result<T>> {
        return {
          results: stmt.all(...(boundArgs as never[])) as T[],
          success: true,
          meta: {
            duration: 0,
            size_after: 0,
            rows_read: 0,
            rows_written: 0,
            last_row_id: 0,
            changed_db: false,
            changes: 0,
          },
        };
      },
      async run<T = unknown>(): Promise<D1Result<T>> {
        const info = stmt.run(...(boundArgs as never[]));
        return {
          results: [],
          success: true,
          meta: {
            duration: 0,
            size_after: 0,
            rows_read: 0,
            rows_written: Number(info.changes),
            last_row_id: Number(info.lastInsertRowid),
            changed_db: Number(info.changes) > 0,
            changes: Number(info.changes),
          },
        };
      },
      async raw<T = unknown[]>(): Promise<T[]> {
        return [];
      },
    } as unknown as D1PreparedStatement;
  };

  return {
    prepare: (q: string) => makeStatement(q),
    async batch<T = unknown>(stmts: D1PreparedStatement[]) {
      const results: D1Result<T>[] = [];
      for (const s of stmts) results.push(await s.run<T>());
      return results;
    },
    async exec(q: string) {
      sqlite.exec(q);
      return { count: 1, duration: 0 };
    },
    async dump() {
      return new ArrayBuffer(0);
    },
  } as unknown as D1Database;
}

describe('formatViewCount', () => {
  it('formats non-negative integer counts cleanly and clamps invalid numbers', () => {
    expect(formatViewCount(0)).toBe('0');
    expect(formatViewCount(1)).toBe('1');
    expect(formatViewCount(1204)).toBe('1,204');
    expect(formatViewCount(42.9)).toBe('42');
    expect(formatViewCount(-10)).toBe('0');
    expect(formatViewCount(Number.NaN)).toBe('0');
  });
});

describe('shouldCountPageView', () => {
  it('counts normal public 200 GET requests and skips HEAD, non-2xx, admin, prefetch, and crawlers', () => {
    expect(
      shouldCountPageView({
        method: 'GET',
        pathname: '/',
        status: 200,
        headers: new Headers({ 'user-agent': 'Mozilla/5.0' }),
      }),
    ).toBe(true);

    expect(
      shouldCountPageView({
        method: 'GET',
        pathname: '/projects',
        status: 200,
        headers: new Headers({ 'user-agent': 'curl/8.5.0' }),
      }),
    ).toBe(true);

    expect(
      shouldCountPageView({
        method: 'HEAD',
        pathname: '/',
        status: 200,
        headers: new Headers(),
      }),
    ).toBe(false);

    expect(
      shouldCountPageView({
        method: 'GET',
        pathname: '/missing',
        status: 404,
        headers: new Headers(),
      }),
    ).toBe(false);

    expect(
      shouldCountPageView({
        method: 'GET',
        pathname: '/',
        status: 200,
        noindex: true,
        headers: new Headers(),
      }),
    ).toBe(false);

    expect(
      shouldCountPageView({
        method: 'GET',
        pathname: '/studio',
        status: 200,
        headers: new Headers(),
      }),
    ).toBe(false);

    expect(
      shouldCountPageView({
        method: 'GET',
        pathname: '/login',
        status: 200,
        headers: new Headers(),
      }),
    ).toBe(false);

    expect(
      shouldCountPageView({
        method: 'GET',
        pathname: '/blog',
        status: 200,
        headers: new Headers({ 'sec-purpose': 'prefetch;prerender' }),
      }),
    ).toBe(false);

    expect(
      shouldCountPageView({
        method: 'GET',
        pathname: '/blog',
        status: 200,
        headers: new Headers({ 'sec-purpose': 'prerender' }),
      }),
    ).toBe(false);

    expect(
      shouldCountPageView({
        method: 'GET',
        pathname: '/login/',
        status: 200,
        headers: new Headers(),
      }),
    ).toBe(false);

    expect(
      shouldCountPageView({
        method: 'GET',
        pathname: '/blog',
        status: 200,
        headers: new Headers({ purpose: 'prefetch' }),
      }),
    ).toBe(false);

    expect(
      shouldCountPageView({
        method: 'GET',
        pathname: '/',
        status: 200,
        headers: new Headers({ 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' }),
      }),
    ).toBe(false);

    expect(
      shouldCountPageView({
        method: 'GET',
        pathname: '/',
        status: 200,
        headers: new Headers({ 'user-agent': 'Discordbot/2.0' }),
      }),
    ).toBe(false);

    expect(
      shouldCountPageView({
        method: 'GET',
        pathname: '/',
        status: 200,
        headers: new Headers({ 'user-agent': 'Google-InspectionTool/1.0' }),
      }),
    ).toBe(false);

    expect(
      shouldCountPageView({
        method: 'GET',
        pathname: '/',
        status: 200,
        headers: new Headers({ 'user-agent': 'Vercelbot/1.0' }),
      }),
    ).toBe(false);
  });
});

describe('KV REST view store & config', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    resetViewsFallbackCache();
    vi.restoreAllMocks();
  });

  it('parses Upstash / Vercel KV config and validates URLs', () => {
    const locals = {
      auth: { isAuthenticated: false, username: null },
      runtime: {
        env: {
          UPSTASH_REDIS_REST_URL: 'https://redis.example.com///',
          UPSTASH_REDIS_REST_TOKEN: 'secret-token',
          SITE_VIEWS_KEY: 'custom:views',
        },
      },
    } as unknown as App.Locals;

    expect(getViewsKvConfig(locals)).toEqual({
      url: 'https://redis.example.com',
      token: 'secret-token',
      key: 'custom:views',
    });
    expect(getViewsStorageKind(locals)).toBe('kv');

    const badUrlLocals = {
      auth: { isAuthenticated: false, username: null },
      runtime: {
        env: {
          KV_REST_API_URL: 'javascript:alert(1)',
          KV_REST_API_TOKEN: 'tok',
        },
      },
    } as unknown as App.Locals;
    expect(getViewsKvConfig(badUrlLocals)).toBeNull();
    expect(getViewsStorageKind(badUrlLocals)).toBe('memory');

    const malformedUrlLocals = {
      auth: { isAuthenticated: false, username: null },
      runtime: {
        env: {
          UPSTASH_REDIS_REST_URL: 'not a valid url',
          UPSTASH_REDIS_REST_TOKEN: 'tok',
        },
      },
    } as unknown as App.Locals;
    expect(getViewsKvConfig(malformedUrlLocals)).toBeNull();

    // Unpaired UPSTASH_REDIS_REST_URL must not mix with KV_REST_API_TOKEN; falls back to complete KV pair
    const unpairedLocals = {
      auth: { isAuthenticated: false, username: null },
      runtime: {
        env: {
          UPSTASH_REDIS_REST_URL: 'https://incomplete.example.com',
          KV_REST_API_URL: 'https://kv-complete.example.com',
          KV_REST_API_TOKEN: 'kv-complete-token',
        },
      },
    } as unknown as App.Locals;
    expect(getViewsKvConfig(unpairedLocals)).toEqual({
      url: 'https://kv-complete.example.com',
      token: 'kv-complete-token',
      key: 'portfolio:site:total_views',
    });
  });

  it('parses Redis REST payloads and rejects malformed responses', () => {
    expect(parseRedisCountResult({ result: null })).toBe(0);
    expect(parseRedisCountResult({ result: 15 })).toBe(15);
    expect(parseRedisCountResult({ result: '2048' })).toBe(2048);
    expect(() => parseRedisCountResult({ error: 'ERR wrong type' })).toThrow('ERR wrong type');
    expect(() => parseRedisCountResult({ result: 'not-a-number' })).toThrow();
    expect(() => parseRedisCountResult(null)).toThrow();
  });

  it('executes KV INCR/GET commands and preserves last known count on transient failures', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: 55 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: '55' }), { status: 200 }))
      .mockRejectedValueOnce(new Error('Network timeout'));

    const locals = {
      auth: { isAuthenticated: false, username: null },
      runtime: {
        env: {
          KV_REST_API_URL: 'https://kv.example.com',
          KV_REST_API_TOKEN: 'kv-token',
        },
      },
    } as unknown as App.Locals;

    const first = await resolveSiteViews({
      locals,
      request: new Request('https://hafidz.is-a.dev/'),
      pathname: '/',
      status: 200,
    });
    expect(first).toBe(55);
    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      'https://kv.example.com',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(['INCR', 'portfolio:site:total_views']),
      }),
    );

    const readOnly = await resolveSiteViews({
      locals,
      request: new Request('https://hafidz.is-a.dev/login'),
      pathname: '/login',
      status: 200,
      noindex: true,
    });
    expect(readOnly).toBe(55);
    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      'https://kv.example.com',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(['GET', 'portfolio:site:total_views']),
      }),
    );

    const degraded = await resolveSiteViews({
      locals,
      request: new Request('https://hafidz.is-a.dev/projects'),
      pathname: '/projects',
      status: 200,
    });
    expect(degraded).toBe(55);
    expect(errSpy).toHaveBeenCalled();

    // HEAD requests skip KV network calls completely
    const headCount = await resolveSiteViews({
      locals,
      request: new Request('https://hafidz.is-a.dev/', { method: 'HEAD' }),
      pathname: '/',
      status: 200,
    });
    expect(headCount).toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(3);

    // Out-of-order lower read must not regress cached fallback below highest observed count
    fetchSpy
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: 60 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: 58 }), { status: 200 }))
      .mockRejectedValueOnce(new Error('Transient blip'));
    expect(
      await resolveSiteViews({
        locals,
        request: new Request('https://hafidz.is-a.dev/'),
        pathname: '/',
        status: 200,
      }),
    ).toBe(60);
    expect(
      await resolveSiteViews({
        locals,
        request: new Request('https://hafidz.is-a.dev/login'),
        pathname: '/login',
        status: 200,
        noindex: true,
      }),
    ).toBe(58);
    expect(
      await resolveSiteViews({
        locals,
        request: new Request('https://hafidz.is-a.dev/projects'),
        pathname: '/projects',
        status: 200,
      }),
    ).toBe(60);
  });

  it('returns null when KV fails before any successful read and rejects HTTP error status', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('Unauthorized', { status: 401 }));
    await expect(
      executeKvCommand(
        { url: 'https://kv.example.com', token: 'bad', key: 'k' },
        ['GET', 'k'],
      ),
    ).rejects.toThrow('KV REST HTTP 401');

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Down'));
    const locals = {
      auth: { isAuthenticated: false, username: null },
      runtime: {
        env: {
          UPSTASH_REDIS_REST_URL: 'https://kv.example.com',
          UPSTASH_REDIS_REST_TOKEN: 'tok',
        },
      },
    } as unknown as App.Locals;
    expect(
      await resolveSiteViews({
        locals,
        request: new Request('https://hafidz.is-a.dev/'),
        pathname: '/',
        status: 200,
      }),
    ).toBeNull();
    expect(errSpy).toHaveBeenCalled();
  });

  it('resolves views cleanly on D1, memory fallback, and skips editor pages', async () => {
    const db = makeSqliteD1();
    const d1Locals = {
      auth: { isAuthenticated: false, username: null },
      runtime: { env: { DB: db } },
    } as unknown as App.Locals;

    expect(getViewsStorageKind(d1Locals)).toBe('d1');
    expect(
      await resolveSiteViews({
        locals: d1Locals,
        request: new Request('https://hafidz.is-a.dev/'),
        pathname: '/',
        status: 200,
      }),
    ).toBe(1);
    expect(
      await resolveSiteViews({
        locals: d1Locals,
        request: new Request('https://hafidz.is-a.dev/404'),
        pathname: '/404',
        status: 404,
        noindex: true,
      }),
    ).toBe(1);
    expect(
      await resolveSiteViews({
        locals: d1Locals,
        request: new Request('https://hafidz.is-a.dev/studio/new'),
        pathname: '/studio/new',
        status: 200,
        noindex: true,
        isEditor: true,
      }),
    ).toBeNull();

    const memLocals = {
      auth: { isAuthenticated: false, username: null },
    } as unknown as App.Locals;
    const before = await resolveSiteViews({
      locals: memLocals,
      request: new Request('https://hafidz.is-a.dev/login'),
      pathname: '/login',
      status: 200,
      noindex: true,
    });
    const after = await resolveSiteViews({
      locals: memLocals,
      request: new Request('https://hafidz.is-a.dev/music'),
      pathname: '/music',
      status: 200,
    });
    expect(typeof before).toBe('number');
    expect(after).toBe((before ?? 0) + 1);

    // Unexpected D1 errors degrade gracefully to null instead of crashing SSR
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const brokenD1 = {
      prepare() {
        throw new Error('D1 transient failure');
      },
    } as unknown as D1Database;
    expect(
      await resolveSiteViews({
        locals: {
          auth: { isAuthenticated: false, username: null },
          runtime: { env: { DB: brokenD1 } },
        } as unknown as App.Locals,
        request: new Request('https://hafidz.is-a.dev/'),
        pathname: '/',
        status: 200,
      }),
    ).toBeNull();
    expect(errSpy).toHaveBeenCalled();
  });
});
