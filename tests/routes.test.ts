import fs from 'node:fs';
import path from 'node:path';
import type { APIContext } from 'astro';
import { describe, expect, it } from 'vitest';
import { GET as healthGet } from '../src/pages/api/health';
import { POST as loginPost } from '../src/pages/api/auth/login';
import { POST as logoutPost } from '../src/pages/api/auth/logout';
import { GET as profileGet, PUT as profilePut } from '../src/pages/api/profile';
import { GET as postsGet, POST as postsPost } from '../src/pages/api/posts/index';
import {
  DELETE as postDelete,
  GET as postGet,
  PATCH as postPatch,
} from '../src/pages/api/posts/[slug]';
import { POST as previewPost } from '../src/pages/api/posts/preview';
import { GET as songsGet, POST as songsPost } from '../src/pages/api/songs/index';
import { DELETE as songDelete, PATCH as songPatch } from '../src/pages/api/songs/[id]';
import { GET as devicesGet, POST as devicesPost } from '../src/pages/api/devices/index';
import { DELETE as deviceDelete, PATCH as devicePatch } from '../src/pages/api/devices/[id]';
import { GET as projectsGet, POST as projectsPost } from '../src/pages/api/projects/index';
import { DELETE as projectDelete, PATCH as projectPatch } from '../src/pages/api/projects/[id]';
import { POST as mediaPost } from '../src/pages/api/media';
import { GET as mediaGet } from '../src/pages/media/[...key]';
import { resetLoginRateLimitStore } from '../src/lib/auth';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const VERCEL_OUTPUT_DIR = path.resolve(process.cwd(), '.vercel', 'output');

function makeContext(options: {
  url?: string;
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  params?: Record<string, string>;
  isAuthenticated?: boolean;
}): APIContext {
  const url = new URL(options.url ?? 'http://localhost:4321/api/test');
  const headers = new Headers(options.headers);
  let rawBody: string | undefined;
  if (options.body !== undefined) {
    rawBody = JSON.stringify(options.body);
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
  }
  const request = new Request(url.toString(), {
    method: options.method ?? 'GET',
    headers,
    body: rawBody,
  });

  return {
    url,
    request,
    params: options.params ?? {},
    locals: {
      auth: {
        isAuthenticated: options.isAuthenticated ?? false,
        username: options.isAuthenticated ? 'admin' : null,
      },
    },
    redirect: (location: string, status = 302) =>
      new Response(null, { status, headers: { Location: location } }),
  } as unknown as APIContext;
}

describe('built Cloudflare Worker / Vercel SSR output and dual-target adapter config', () => {
  it('emits valid SSR bundle and routing manifest for active build target(s)', () => {
    const workerEntry = path.join(DIST_DIR, '_worker.js', 'index.js');
    const routesManifest = path.join(DIST_DIR, '_routes.json');
    const vercelConfig = path.join(VERCEL_OUTPUT_DIR, 'config.json');
    const vercelEntry = path.join(
      VERCEL_OUTPUT_DIR,
      'functions',
      '_render.func',
      'dist',
      'server',
      'entry.mjs',
    );

    const hasCloudflareBuild = fs.existsSync(workerEntry);
    const hasVercelBuild = fs.existsSync(vercelConfig);
    expect(
      hasCloudflareBuild || hasVercelBuild,
      'Expected either Cloudflare dist/_worker.js or Vercel .vercel/output build artifacts to exist',
    ).toBe(true);

    if (hasCloudflareBuild) {
      expect(fs.existsSync(workerEntry), `Missing worker entrypoint: ${workerEntry}`).toBe(true);
      expect(fs.existsSync(routesManifest), `Missing routes manifest: ${routesManifest}`).toBe(true);
    }

    if (hasVercelBuild) {
      expect(fs.existsSync(vercelEntry), `Missing Vercel SSR entrypoint: ${vercelEntry}`).toBe(true);
      const parsedConfig = JSON.parse(fs.readFileSync(vercelConfig, 'utf-8')) as {
        version?: number;
        routes?: Array<{ src?: string; dest?: string }>;
      };
      expect(parsedConfig.version).toBe(3);
      expect(parsedConfig.routes?.some((r) => r.dest === '_render')).toBe(true);
    }
  });

  it('configures @astrojs/vercel on Vercel and memory session driver in astro.config.mjs', () => {
    const astroConfig = fs.readFileSync(path.resolve(process.cwd(), 'astro.config.mjs'), 'utf-8');
    expect(astroConfig).toContain("import vercel from '@astrojs/vercel'");
    expect(astroConfig).toContain("import cloudflare from '@astrojs/cloudflare'");
    expect(astroConfig).toContain('process.env.VERCEL');
    expect(astroConfig).toContain("driver: 'memory'");

    // Ensure tiny page scripts are not inlined without CSP nonces
    const loginPage = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/login.astro'), 'utf-8');
    expect(loginPage).not.toMatch(/<script\b/);

    const middleware = fs.readFileSync(path.resolve(process.cwd(), 'src/middleware.ts'), 'utf-8');
    expect(middleware).toContain("context.request.headers.has('x-astro-path')");
    expect(middleware).not.toContain('x-astro-middleware-secret');
  });
});

describe('API endpoints authorization, validation, and CRUD', () => {
  it('reports health status cleanly', async () => {
    const res = await healthGet(makeContext({ url: 'http://localhost/api/health' }));
    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; storage: string; views?: string };
    expect(json.ok).toBe(true);
    expect(json.storage).toBe('memory');
    expect(['d1', 'kv', 'memory']).toContain(json.views);
  });

  it('rejects unauthenticated and cross-site mutations', async () => {
    const unauthRes = await postsPost(
      makeContext({
        method: 'POST',
        body: { title: 'Blocked', description: '', body: '', draft: false },
      }),
    );
    expect(unauthRes.status).toBe(401);

    const csrfRes = await postsPost(
      makeContext({
        method: 'POST',
        isAuthenticated: true,
        headers: { Origin: 'https://evil.example' },
        body: { title: 'CSRF', description: '', body: '', draft: false },
      }),
    );
    expect(csrfRes.status).toBe(403);
  });

  it('handles auth login and logout cleanly', async () => {
    process.env.ADMIN_USERNAME = 'admin';
    process.env.ADMIN_PASSWORD = 'test-password-123';
    process.env.SESSION_SECRET = '0123456789abcdef0123456789abcdef';

    const badLogin = await loginPost(
      makeContext({
        method: 'POST',
        url: 'https://portfolio.example/api/auth/login',
        body: { username: 'admin', password: 'wrong' },
      }),
    );
    expect(badLogin.status).toBe(401);

    const missingUserLogin = await loginPost(
      makeContext({
        method: 'POST',
        url: 'https://portfolio.example/api/auth/login',
        body: { password: 'test-password-123' },
      }),
    );
    expect(missingUserLogin.status).toBe(400);

    const okLogin = await loginPost(
      makeContext({
        method: 'POST',
        url: 'https://portfolio.example/api/auth/login',
        body: { username: 'admin', password: 'test-password-123' },
      }),
    );
    expect(okLogin.status).toBe(200);
    expect(okLogin.headers.get('Set-Cookie')).toContain('portfolio_session=');

    const logoutRes = await logoutPost(
      makeContext({
        method: 'POST',
        url: 'https://portfolio.example/api/auth/logout',
        headers: { Accept: 'application/json' },
      }),
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get('Set-Cookie')).toContain('Max-Age=0');
  });

  it('supports profile GET/PUT, posts CRUD + preview, and 404s', async () => {
    const getProf = await profileGet(makeContext({}));
    expect(getProf.status).toBe(200);

    const putProf = await profilePut(
      makeContext({
        method: 'PUT',
        isAuthenticated: true,
        body: {
          wordmark: 'Lunia Test',
          description: 'Builder',
          footerDomain: 'test.moe',
          avatar: '/images/avatar.svg',
          initials: 'LT',
          greeting: 'Hi there.',
          bio: 'Testing full stack.',
          githubUsername: '',
          homeMusicCount: 1,
          homePostsCount: 2,
          homeProjectsCount: 3,
          chips: [{ icon: 'location_on', srLabel: 'Location', text: 'ID' }],
          socials: [{ platform: 'github', label: 'GitHub', href: 'https://github.com/octocat' }],
          footerLinks: [{ label: 'GitHub', href: 'https://github.com/octocat' }],
        },
      }),
    );
    expect(putProf.status).toBe(200);

    const createdRes = await postsPost(
      makeContext({
        method: 'POST',
        isAuthenticated: true,
        body: {
          slug: 'api-test-post',
          title: 'API Test Post',
          description: 'Testing posts API',
          body: '# Hello\n\n<script>alert(1)</script>',
          pubDate: '2026-11-15',
          draft: true,
        },
      }),
    );
    expect(createdRes.status).toBe(201);

    // Public list hides draft
    const pubList = await postsGet(makeContext({ isAuthenticated: false }));
    const pubJson = (await pubList.json()) as { posts: Array<{ slug: string }> };
    expect(pubJson.posts.some((p) => p.slug === 'api-test-post')).toBe(false);

    // Public single post returns 404 for draft
    const hiddenDraft = await postGet(
      makeContext({ isAuthenticated: false, params: { slug: 'api-test-post' } }),
    );
    expect(hiddenDraft.status).toBe(404);

    // Authenticated PATCH & preview
    const patched = await postPatch(
      makeContext({
        method: 'PATCH',
        isAuthenticated: true,
        params: { slug: 'api-test-post' },
        body: { draft: false },
      }),
    );
    expect(patched.status).toBe(200);

    const preview = await previewPost(
      makeContext({
        method: 'POST',
        isAuthenticated: true,
        body: { markdown: '**Bold** <script>evil()</script>' },
      }),
    );
    const previewJson = (await preview.json()) as { html: string };
    expect(previewJson.html).toContain('<strong>Bold</strong>');
    expect(previewJson.html).not.toContain('<script');

    const deleted = await postDelete(
      makeContext({
        method: 'DELETE',
        isAuthenticated: true,
        params: { slug: 'api-test-post' },
      }),
    );
    expect(deleted.status).toBe(200);

    // Invalid JSON body & Zod validation error paths
    const badJson = await postsPost({
      ...makeContext({ method: 'POST', isAuthenticated: true }),
      request: new Request('http://localhost/api/posts', {
        method: 'POST',
        body: '{not-json',
        headers: { 'Content-Type': 'application/json' },
      }),
    } as unknown as APIContext);
    expect(badJson.status).toBe(400);

    const invalidPost = await postsPost(
      makeContext({
        method: 'POST',
        isAuthenticated: true,
        body: { title: '', description: '', body: '', draft: false },
      }),
    );
    expect(invalidPost.status).toBe(400);

    const missingDelete = await postDelete(
      makeContext({
        method: 'DELETE',
        isAuthenticated: true,
        params: { slug: 'does-not-exist' },
      }),
    );
    expect(missingDelete.status).toBe(404);
  });

  it('supports songs, devices, and projects CRUD endpoints', async () => {
    const songRes = await songsPost(
      makeContext({
        method: 'POST',
        isAuthenticated: true,
        body: {
          title: 'Track 1',
          artist: 'Artist 1',
          durationSeconds: 150,
          url: 'https://open.spotify.com/',
        },
      }),
    );
    expect(songRes.status).toBe(201);
    const songJson = (await songRes.json()) as { song: { id: string } };
    expect((await songsGet(makeContext({}))).status).toBe(200);
    expect(
      (
        await songPatch(
          makeContext({
            method: 'PATCH',
            isAuthenticated: true,
            params: { id: songJson.song.id },
            body: { title: 'Track Updated' },
          }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await songDelete(
          makeContext({
            method: 'DELETE',
            isAuthenticated: true,
            params: { id: songJson.song.id },
          }),
        )
      ).status,
    ).toBe(200);

    const devRes = await devicesPost(
      makeContext({
        method: 'POST',
        isAuthenticated: true,
        body: { name: 'ThinkPad', software: 'Fedora', kind: 'computer' },
      }),
    );
    expect(devRes.status).toBe(201);
    const devJson = (await devRes.json()) as { device: { id: string } };
    expect((await devicesGet(makeContext({}))).status).toBe(200);
    expect(
      (
        await devicePatch(
          makeContext({
            method: 'PATCH',
            isAuthenticated: true,
            params: { id: devJson.device.id },
            body: { software: 'Arch Linux' },
          }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await deviceDelete(
          makeContext({
            method: 'DELETE',
            isAuthenticated: true,
            params: { id: devJson.device.id },
          }),
        )
      ).status,
    ).toBe(200);

    const projRes = await projectsPost(
      makeContext({
        method: 'POST',
        isAuthenticated: true,
        body: {
          title: 'Test Project',
          summary: 'Summary',
          tags: ['Astro'],
          status: 'Active',
          featured: true,
        },
      }),
    );
    expect(projRes.status).toBe(201);
    const projJson = (await projRes.json()) as { project: { id: string } };
    expect((await projectsGet(makeContext({}))).status).toBe(200);
    expect(
      (
        await projectPatch(
          makeContext({
            method: 'PATCH',
            isAuthenticated: true,
            params: { id: projJson.project.id },
            body: { status: 'Shipped' },
          }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await projectDelete(
          makeContext({
            method: 'DELETE',
            isAuthenticated: true,
            params: { id: projJson.project.id },
          }),
        )
      ).status,
    ).toBe(200);
  });

  it('validates media magic bytes, size limits, and path traversal', async () => {
    const store = new Map<string, { body: ArrayBuffer; contentType: string; cacheControl: string }>();
    const mockBucket = {
      async put(key: string, value: ArrayBuffer, opts?: { httpMetadata?: { contentType?: string; cacheControl?: string } }) {
        store.set(key, {
          body: value,
          contentType: opts?.httpMetadata?.contentType ?? 'application/octet-stream',
          cacheControl: opts?.httpMetadata?.cacheControl ?? 'public, max-age=31536000, immutable',
        });
      },
      async get(key: string) {
        const item = store.get(key);
        if (!item) return null;
        return {
          body: item.body,
          httpEtag: '"test-etag"',
          httpMetadata: { contentType: item.contentType, cacheControl: item.cacheControl },
        };
      },
    };

    // Spoofed PNG (HTML inside image/png)
    const spoofForm = new FormData();
    spoofForm.append('file', new Blob(['<html><script>alert(1)</script></html>'], { type: 'image/png' }), 'evil.png');
    const spoofRes = await mediaPost({
      ...makeContext({ method: 'POST', isAuthenticated: true }),
      request: new Request('http://localhost:4321/api/media', { method: 'POST', body: spoofForm }),
      locals: {
        auth: { isAuthenticated: true, username: 'admin' },
        runtime: { env: { MEDIA: mockBucket } },
      },
    } as unknown as APIContext);
    expect(spoofRes.status).toBe(400);

    // Valid PNG magic bytes
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const validForm = new FormData();
    validForm.append('file', new Blob([pngBytes], { type: 'image/png' }), 'ok.png');
    const okRes = await mediaPost({
      ...makeContext({ method: 'POST', isAuthenticated: true }),
      request: new Request('http://localhost:4321/api/media', { method: 'POST', body: validForm }),
      locals: {
        auth: { isAuthenticated: true, username: 'admin' },
        runtime: { env: { MEDIA: mockBucket } },
      },
    } as unknown as APIContext);
    expect(okRes.status).toBe(201);
    const { key } = (await okRes.json()) as { key: string };

    const getRes = await mediaGet({
      params: { key },
      locals: { runtime: { env: { MEDIA: mockBucket } } },
    } as unknown as APIContext);
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(getRes.headers.get('Content-Security-Policy')).toContain('sandbox');
    expect(getRes.headers.get('Cross-Origin-Resource-Policy')).toBe('same-origin');

    const notModifiedRes = await mediaGet({
      params: { key },
      request: new Request(`http://localhost:4321/media/${key}`, {
        headers: { 'If-None-Match': '"test-etag"' },
      }),
      locals: { runtime: { env: { MEDIA: mockBucket } } },
    } as unknown as APIContext);
    expect(notModifiedRes.status).toBe(304);

    const traversalRes = await mediaGet({
      params: { key: '../etc/passwd' },
      locals: { runtime: { env: { MEDIA: mockBucket } } },
    } as unknown as APIContext);
    expect(traversalRes.status).toBe(404);
  });

  it('rejects non-JSON Content-Type (415), missing Content-Type (415), oversized JSON payloads (413), and brute-force logins (429)', async () => {
    const textPlainReq = await postsPost({
      ...makeContext({ method: 'POST', isAuthenticated: true }),
      request: new Request('http://localhost/api/posts', {
        method: 'POST',
        body: JSON.stringify({ title: 'Test', description: '', body: '', draft: false }),
        headers: { 'Content-Type': 'text/plain' },
      }),
    } as unknown as APIContext);
    expect(textPlainReq.status).toBe(415);

    const missingCtReq = await postsPost({
      ...makeContext({ method: 'POST', isAuthenticated: true }),
      request: {
        url: 'http://localhost/api/posts',
        method: 'POST',
        headers: new Headers(),
        body: null,
        text: async () => JSON.stringify({ title: 'Test' }),
      } as unknown as Request,
    } as unknown as APIContext);
    expect(missingCtReq.status).toBe(415);

    const hugeReq = await postsPost({
      ...makeContext({ method: 'POST', isAuthenticated: true }),
      request: new Request('http://localhost/api/posts', {
        method: 'POST',
        body: JSON.stringify({ title: 'Big', description: '', body: 'a'.repeat(270_000), draft: false }),
        headers: { 'Content-Type': 'application/json' },
      }),
    } as unknown as APIContext);
    expect(hugeReq.status).toBe(413);

    const streamedHugeReq = await postsPost({
      ...makeContext({ method: 'POST', isAuthenticated: true }),
      request: new Request('http://localhost/api/posts', {
        method: 'POST',
        duplex: 'half',
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('{"body":"'));
            controller.enqueue(new Uint8Array(270_000).fill(97));
            controller.enqueue(new TextEncoder().encode('"}'));
            controller.close();
          },
        }),
        headers: { 'Content-Type': 'application/json' },
      } as RequestInit),
    } as unknown as APIContext);
    expect(streamedHugeReq.status).toBe(413);

    resetLoginRateLimitStore();
    process.env.ADMIN_USERNAME = 'admin';
    process.env.ADMIN_PASSWORD = 'test-password-123';
    process.env.SESSION_SECRET = '0123456789abcdef0123456789abcdef';

    for (let i = 0; i < 10; i++) {
      const res = await loginPost(
        makeContext({
          method: 'POST',
          url: 'https://portfolio.example/api/auth/login',
          headers: { 'CF-Connecting-IP': '192.0.2.99' },
          body: { username: 'admin', password: 'wrong' },
        }),
      );
      expect(res.status).toBe(401);
    }

    const rateLimited = await loginPost(
      makeContext({
        method: 'POST',
        url: 'https://portfolio.example/api/auth/login',
        headers: { 'CF-Connecting-IP': '192.0.2.99' },
        body: { username: 'admin', password: 'test-password-123' },
      }),
    );
    expect(rateLimited.status).toBe(429);
    expect(rateLimited.headers.get('Retry-After')).toBeTruthy();
    resetLoginRateLimitStore();
  });
});
