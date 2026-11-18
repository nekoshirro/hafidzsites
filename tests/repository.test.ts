import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { D1Database, D1PreparedStatement, D1Result } from '@cloudflare/workers-types';
import { describe, expect, it } from 'vitest';
import {
  ConflictError,
  D1PortfolioRepository,
  MemoryPortfolioRepository,
} from '../src/lib/repository';

function createSqliteD1(migrationSql: string): D1Database {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(migrationSql);

  const makeStatement = (query: string, boundArgs: unknown[] = []): D1PreparedStatement => {
    const stmt = sqlite.prepare(query);
    return {
      bind(...values: unknown[]) {
        return makeStatement(query, values);
      },
      async first<T = unknown>(colName?: string): Promise<T | null> {
        const row = stmt.get(...(boundArgs as never[])) as Record<string, unknown> | undefined;
        if (!row) return null;
        if (colName) return (row[colName] as T) ?? null;
        return row as T;
      },
      async all<T = unknown>(): Promise<D1Result<T>> {
        const results = stmt.all(...(boundArgs as never[])) as T[];
        return {
          results,
          success: true,
          meta: {
            duration: 0,
            size_after: 0,
            rows_read: results.length,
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
    prepare(query: string) {
      return makeStatement(query);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      const results: D1Result<T>[] = [];
      for (const s of statements) {
        results.push(await s.run<T>());
      }
      return results;
    },
    async exec(query: string) {
      sqlite.exec(query);
      return { count: 1, duration: 0 };
    },
    async dump() {
      return new ArrayBuffer(0);
    },
  } as unknown as D1Database;
}

describe('MemoryPortfolioRepository', () => {
  it('supports profile read and immutable update', async () => {
    const repo = new MemoryPortfolioRepository();
    const initial = await repo.getProfile();
    expect(initial.wordmark).toBe('Hafidz Muzakky');

    const updated = await repo.updateProfile({
      wordmark: 'Hafidz',
      description: 'Updated description',
      footerDomain: 'hafidz.dev',
      avatar: '/images/avatar.svg',
      initials: 'HM',
      greeting: 'Halo.',
      bio: 'Systems builder.',
      githubUsername: 'octocat',
      homeMusicCount: 2,
      homePostsCount: 3,
      homeProjectsCount: 2,
      chips: [{ icon: 'code', srLabel: 'Role', text: 'Engineer' }],
      socials: [{ platform: 'github', label: 'GitHub', href: 'https://github.com/octocat' }],
      footerLinks: [{ label: 'Email', href: 'mailto:hi@hafidz.dev' }],
    });

    expect(updated.wordmark).toBe('Hafidz');
    expect(updated.greeting).toBe('Halo.');
    expect(updated.chips).toHaveLength(1);
  });

  it('supports full blog post CRUD, draft filtering, and conflict detection', async () => {
    const repo = new MemoryPortfolioRepository();

    const draft = await repo.createPost({
      title: 'Secret Draft',
      description: 'Work in progress',
      body: 'Draft body',
      pubDate: '2026-11-16',
      draft: true,
    });
    expect(draft.slug).toBe('secret-draft');

    const publicPosts = await repo.listPosts({ includeDrafts: false });
    expect(publicPosts.some((p) => p.slug === 'secret-draft')).toBe(false);

    const allPosts = await repo.listPosts({ includeDrafts: true });
    expect(allPosts.some((p) => p.slug === 'secret-draft')).toBe(true);

    await expect(
      repo.createPost({
        slug: 'secret-draft',
        title: 'Duplicate',
        description: '',
        body: '',
        draft: false,
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    const published = await repo.updatePost('secret-draft', {
      draft: false,
      title: 'Published Draft',
    });
    expect(published?.draft).toBe(false);
    expect(published?.title).toBe('Published Draft');

    expect(await repo.deletePost('secret-draft')).toBe(true);
    expect(await repo.deletePost('secret-draft')).toBe(false);
  });

  it('supports CRUD for songs, devices, and projects', async () => {
    const repo = new MemoryPortfolioRepository();

    const song = await repo.createSong({
      title: 'Test Song',
      artist: 'Test Artist',
      durationSeconds: 180,
      url: 'https://open.spotify.com/',
    });
    expect((await repo.updateSong(song.id, { title: 'Renamed Song' }))?.title).toBe('Renamed Song');
    expect(await repo.deleteSong(song.id)).toBe(true);
    expect(await repo.updateSong('missing', { title: 'Nope' })).toBeNull();

    const device = await repo.createDevice({
      name: 'iPad Air',
      software: 'iPadOS 18',
      kind: 'tablet',
    });
    expect((await repo.updateDevice(device.id, { software: 'iPadOS 19' }))?.software).toBe('iPadOS 19');
    expect(await repo.deleteDevice(device.id)).toBe(true);

    const project = await repo.createProject({
      title: 'Edge API',
      summary: 'Fast worker API',
      tags: ['Workers', 'D1'],
      status: 'Active',
      repoUrl: 'https://github.com/example/edge-api',
      liveUrl: 'https://edge.example.com',
      featured: false,
    });
    const featuredOnly = await repo.listProjects({ featuredOnly: true });
    expect(featuredOnly.some((p) => p.id === project.id)).toBe(false);
    expect((await repo.updateProject(project.id, { featured: true }))?.featured).toBe(true);
    expect(await repo.deleteProject(project.id)).toBe(true);
  });

  it('tracks cumulative site views and never resets on profile updates', async () => {
    const repo = new MemoryPortfolioRepository();
    expect(await repo.getTotalViews()).toBe(0);
    expect(await repo.incrementTotalViews()).toBe(1);
    expect(await repo.incrementTotalViews()).toBe(2);

    await repo.updateProfile({
      wordmark: 'Updated',
      description: 'Desc',
      footerDomain: 'example.dev',
      avatar: '',
      initials: 'UP',
      greeting: 'Hi.',
      bio: 'Bio.',
      githubUsername: '',
      homeMusicCount: 1,
      homePostsCount: 2,
      homeProjectsCount: 3,
      chips: [],
      socials: [],
      footerLinks: [],
    });

    expect(await repo.getTotalViews()).toBe(2);
    expect(await repo.incrementTotalViews()).toBe(3);
  });
});

describe('D1PortfolioRepository with SQLite migrations', () => {
  const migrationPath = path.resolve(process.cwd(), 'migrations', '0001_initial.sql');
  const viewsMigrationPath = path.resolve(process.cwd(), 'migrations', '0002_site_views.sql');
  const migrationSql = fs.readFileSync(migrationPath, 'utf8');
  const viewsMigrationSql = fs.readFileSync(viewsMigrationPath, 'utf8');

  it('auto-creates schema on an empty D1 database when migrations were not applied yet', async () => {
    const emptyDb = createSqliteD1('');
    const repo = new D1PortfolioRepository(emptyDb);
    const [profile, posts] = await Promise.all([
      repo.getProfile(),
      repo.listPosts({ includeDrafts: false }),
    ]);
    expect(profile.wordmark).toBe('Hafidz Muzakky');
    expect(profile.devices.length).toBeGreaterThanOrEqual(4);
    expect(posts.length).toBeGreaterThanOrEqual(4);

    const slimProfile = await repo.getProfile({ includeLists: false });
    expect(slimProfile.wordmark).toBe('Hafidz Muzakky');
    expect(slimProfile.songs).toEqual([]);
    expect(slimProfile.devices).toEqual([]);
    expect(slimProfile.projects).toEqual([]);
  });

  it('auto-seeds initial data and performs full CRUD against SQLite D1', async () => {
    const db = createSqliteD1(migrationSql);
    const repo = new D1PortfolioRepository(db);

    const profile = await repo.getProfile();
    expect(profile.wordmark).toBe('Hafidz Muzakky');
    expect(profile.devices.length).toBeGreaterThanOrEqual(4);
    expect(profile.projects.length).toBeGreaterThanOrEqual(5);
    expect(Array.isArray(profile.songs)).toBe(true);

    const updatedProfile = await repo.updateProfile({
      wordmark: 'Hafidz D1',
      description: 'D1-backed profile',
      footerDomain: 'hafidz.moe',
      avatar: '',
      initials: 'HM',
      greeting: 'Hi there.',
      bio: 'Building on edge.',
      githubUsername: 'octocat',
      homeMusicCount: 1,
      homePostsCount: 2,
      homeProjectsCount: 3,
      chips: [{ icon: 'location_on', srLabel: 'Location', text: 'Jakarta' }],
      socials: [{ platform: 'github', label: 'GitHub', href: 'https://github.com/octocat' }],
      footerLinks: [{ label: 'Email', href: 'mailto:hi@hafidz.moe' }],
    });
    expect(updatedProfile.wordmark).toBe('Hafidz D1');
    expect(updatedProfile.avatar).toBeUndefined();

    // Posts CRUD
    const createdPost = await repo.createPost({
      title: 'D1 Note',
      description: 'Stored in D1',
      body: '## SQLite Edge',
      pubDate: '2026-11-15',
      draft: true,
    });
    expect(createdPost.slug).toBe('d1-note');
    expect(await repo.getPostBySlug('d1-note', { includeDrafts: false })).toBeNull();
    expect((await repo.getPostBySlug('d1-note', { includeDrafts: true }))?.title).toBe('D1 Note');

    await expect(
      repo.createPost({
        slug: 'd1-note',
        title: 'Dup',
        description: '',
        body: '',
        draft: false,
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    const patchedPost = await repo.updatePost('d1-note', {
      slug: 'd1-note-v2',
      draft: false,
      title: 'D1 Note v2',
    });
    expect(patchedPost?.slug).toBe('d1-note-v2');
    expect(patchedPost?.draft).toBe(false);
    expect((await repo.listPosts({ includeDrafts: false })).some((p) => p.slug === 'd1-note-v2')).toBe(
      true,
    );
    expect(await repo.deletePost('d1-note-v2')).toBe(true);
    expect(await repo.updatePost('missing', { title: 'x' })).toBeNull();

    // Songs CRUD
    const song = await repo.createSong({
      title: 'D1 Song',
      artist: 'Artist',
      durationSeconds: 120,
      url: 'https://open.spotify.com/',
    });
    expect((await repo.updateSong(song.id, { title: 'D1 Song 2' }))?.title).toBe('D1 Song 2');
    expect(await repo.deleteSong(song.id)).toBe(true);
    expect(await repo.updateSong('missing', { title: 'x' })).toBeNull();

    // Devices CRUD
    const device = await repo.createDevice({
      name: 'Pixel 9',
      software: 'Android 16',
      kind: 'phone',
    });
    expect((await repo.updateDevice(device.id, { software: 'Android 17' }))?.software).toBe(
      'Android 17',
    );
    expect(await repo.deleteDevice(device.id)).toBe(true);
    expect(await repo.updateDevice('missing', { name: 'x' })).toBeNull();

    // Projects CRUD
    const proj = await repo.createProject({
      title: 'D1 Project',
      summary: 'Edge project',
      tags: ['Astro', 'D1'],
      status: 'Active',
      repoUrl: 'https://github.com/example/d1',
      liveUrl: '/',
      featured: false,
    });
    expect((await repo.listProjects({ featuredOnly: true })).some((p) => p.id === proj.id)).toBe(
      false,
    );
    expect((await repo.updateProject(proj.id, { featured: true, status: 'Shipped' }))?.status).toBe(
      'Shipped',
    );
    expect(await repo.deleteProject(proj.id)).toBe(true);
    expect(await repo.updateProject('missing', { title: 'x' })).toBeNull();
  });

  it('persists cumulative total views in D1 without ever resetting across migrations, seeding, or profile edits', async () => {
    const combinedSql = `${migrationSql}\n${viewsMigrationSql}`;
    const db = createSqliteD1(combinedSql);
    const repo = new D1PortfolioRepository(db);

    expect(await repo.getTotalViews()).toBe(0);
    expect(await repo.incrementTotalViews()).toBe(1);
    expect(await repo.incrementTotalViews()).toBe(2);

    // Re-running migration SQL and profile updates must preserve cumulative view count
    await db.exec(viewsMigrationSql);
    await repo.updateProfile({
      wordmark: 'Persisted',
      description: 'D1',
      footerDomain: 'hafidz.is-a.dev',
      avatar: '',
      initials: 'HM',
      greeting: 'Hi.',
      bio: 'Bio.',
      githubUsername: 'nekoshirro',
      homeMusicCount: 1,
      homePostsCount: 2,
      homeProjectsCount: 3,
      chips: [],
      socials: [],
      footerLinks: [],
    });
    expect(await repo.getTotalViews()).toBe(2);
    expect(await repo.incrementTotalViews()).toBe(3);

    // Existing 0001-only DB (site_profile seeded, site_metrics missing) auto-creates site_metrics safely
    const legacyDb = createSqliteD1(migrationSql);
    const legacyRepo = new D1PortfolioRepository(legacyDb);
    await legacyRepo.getProfile();
    expect(await legacyRepo.getTotalViews()).toBe(0);
    expect(await legacyRepo.incrementTotalViews()).toBe(1);
    expect(await legacyRepo.incrementTotalViews()).toBe(2);

    // Calling incrementTotalViews() directly on a 0001-only DB without calling getTotalViews() first
    const legacyDbDirect = createSqliteD1(migrationSql);
    const legacyRepoDirect = new D1PortfolioRepository(legacyDbDirect);
    await legacyRepoDirect.getProfile();
    expect(await legacyRepoDirect.incrementTotalViews()).toBe(1);
    expect(await legacyRepoDirect.getTotalViews()).toBe(1);

    // Concurrent first increments on an empty DB must initialize and increment atomically
    const freshEmptyDb = createSqliteD1('');
    const freshRepo = new D1PortfolioRepository(freshEmptyDb);
    const [v1, v2] = await Promise.all([
      freshRepo.incrementTotalViews(),
      freshRepo.incrementTotalViews(),
    ]);
    expect([v1, v2].sort((a, b) => a - b)).toEqual([1, 2]);
    expect(await freshRepo.getTotalViews()).toBe(2);

    // Wrapped D1 error (cause: no such table) also triggers safe schema creation
    const wrappedLegacyDb = createSqliteD1(migrationSql);
    const origPrepare = wrappedLegacyDb.prepare.bind(wrappedLegacyDb);
    const wrappedDb = {
      ...wrappedLegacyDb,
      prepare(query: string) {
        const stmt = origPrepare(query);
        const wrapFirst = stmt.first.bind(stmt);
        return {
          ...stmt,
          bind(...values: unknown[]) {
            const bound = stmt.bind(...values);
            const origBoundFirst = bound.first.bind(bound);
            return {
              ...bound,
              async first<T = unknown>(colName?: string) {
                try {
                  return colName ? await origBoundFirst<T>(colName) : await origBoundFirst<T>();
                } catch (err) {
                  throw new Error('D1_ERROR', { cause: err });
                }
              },
            };
          },
          async first<T = unknown>(colName?: string) {
            try {
              return colName ? await wrapFirst<T>(colName) : await wrapFirst<T>();
            } catch (err) {
              throw new Error('D1_ERROR', { cause: err });
            }
          },
        };
      },
    } as unknown as D1Database;
    const wrappedRepo = new D1PortfolioRepository(wrappedDb);
    await wrappedRepo.getProfile();
    expect(await wrappedRepo.incrementTotalViews()).toBe(1);
    expect(await wrappedRepo.getTotalViews()).toBe(1);
  });
});
