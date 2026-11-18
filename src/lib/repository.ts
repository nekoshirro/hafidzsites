import type { D1Database, D1PreparedStatement } from '@cloudflare/workers-types';
import {
  seedBlogPosts,
  siteConfig,
  type DeviceItem,
  type DeviceKind,
  type FooterLink,
  type InfoChip,
  type ProjectItem,
  type ProjectStatus,
  type SiteConfig,
  type SocialLink,
  type SongItem,
} from '../data/site';
import { slugify } from './validation';

export interface BlogPostRecord {
  id: string;
  slug: string;
  title: string;
  description: string;
  body: string;
  pubDate: string; // YYYY-MM-DD
  draft: boolean;
  readingTime: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface SongRecord {
  id: string;
  title: string;
  artist: string;
  durationSeconds: number;
  url: string;
  cover: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface DeviceRecord {
  id: string;
  name: string;
  software: string;
  kind: DeviceKind;
  image: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRecord {
  id: string;
  title: string;
  summary: string;
  tags: string[];
  status: ProjectStatus;
  repoUrl: string;
  liveUrl: string;
  featured: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileUpdateInput {
  wordmark: string;
  description: string;
  footerDomain: string;
  avatar?: string;
  initials: string;
  greeting: string;
  bio: string;
  githubUsername: string;
  homeMusicCount: number;
  homePostsCount: number;
  homeProjectsCount: number;
  chips: InfoChip[];
  socials: SocialLink[];
  footerLinks: FooterLink[];
}

export interface PostCreateInput {
  slug?: string;
  title: string;
  description: string;
  body: string;
  pubDate?: string;
  draft: boolean;
  readingTime?: number | null;
}

export interface PostUpdateInput {
  slug?: string;
  title?: string;
  description?: string;
  body?: string;
  pubDate?: string;
  draft?: boolean;
  readingTime?: number | null;
}

export interface SongInput {
  title: string;
  artist: string;
  durationSeconds: number;
  url: string;
  cover?: string;
  position?: number;
}

export interface DeviceInput {
  name: string;
  software: string;
  kind: DeviceKind;
  image?: string;
  position?: number;
}

export interface ProjectInput {
  title: string;
  summary: string;
  tags: string[];
  status: ProjectStatus;
  repoUrl?: string;
  liveUrl?: string;
  featured: boolean;
  position?: number;
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export interface PortfolioRepository {
  getProfile(options?: { includeLists?: boolean }): Promise<SiteConfig>;
  updateProfile(input: ProfileUpdateInput): Promise<SiteConfig>;

  listPosts(options?: { includeDrafts?: boolean }): Promise<BlogPostRecord[]>;
  getPostBySlug(slug: string, options?: { includeDrafts?: boolean }): Promise<BlogPostRecord | null>;
  createPost(input: PostCreateInput): Promise<BlogPostRecord>;
  updatePost(slug: string, input: PostUpdateInput): Promise<BlogPostRecord | null>;
  deletePost(slug: string): Promise<boolean>;

  listSongs(): Promise<SongRecord[]>;
  createSong(input: SongInput): Promise<SongRecord>;
  updateSong(id: string, input: Partial<SongInput>): Promise<SongRecord | null>;
  deleteSong(id: string): Promise<boolean>;

  listDevices(): Promise<DeviceRecord[]>;
  createDevice(input: DeviceInput): Promise<DeviceRecord>;
  updateDevice(id: string, input: Partial<DeviceInput>): Promise<DeviceRecord | null>;
  deleteDevice(id: string): Promise<boolean>;

  listProjects(options?: { featuredOnly?: boolean }): Promise<ProjectRecord[]>;
  createProject(input: ProjectInput): Promise<ProjectRecord>;
  updateProject(id: string, input: Partial<ProjectInput>): Promise<ProjectRecord | null>;
  deleteProject(id: string): Promise<boolean>;

  getTotalViews(): Promise<number>;
  incrementTotalViews(): Promise<number>;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function generateId(): string {
  return crypto.randomUUID();
}

function resolveUniqueSlug(rawSlug: string | undefined, title: string): string {
  const candidate = rawSlug?.trim() ? slugify(rawSlug) : slugify(title);
  return candidate || `post-${Date.now()}`;
}

function cloneSiteConfigWithLists(
  base: Omit<SiteConfig, 'songs' | 'devices' | 'projects'>,
  songs: readonly SongItem[],
  devices: readonly DeviceItem[],
  projects: readonly ProjectItem[],
): SiteConfig {
  return {
    ...base,
    chips: base.chips.map((c) => ({ ...c })),
    education: (base.education ?? siteConfig.education ?? []).map((e) => ({ ...e })),
    socials: base.socials.map((s) => ({ ...s })),
    footerLinks: base.footerLinks.map((f) => ({ ...f })),
    songs: songs.map((s) => ({ ...s })),
    devices: devices.map((d) => ({ ...d })),
    projects: projects.map((p) => ({ ...p, tags: [...p.tags] })),
  };
}

interface ProfileRow {
  wordmark: string;
  description: string;
  footer_domain: string;
  avatar: string;
  initials: string;
  greeting: string;
  bio: string;
  github_username: string;
  home_music_count: number;
  home_posts_count: number;
  home_projects_count: number;
  chips_json: string;
  socials_json: string;
  footer_links_json: string;
}

interface PostRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  body: string;
  pub_date: string;
  draft: number;
  reading_time: number | null;
  created_at: string;
  updated_at: string;
}

interface SongRow {
  id: string;
  title: string;
  artist: string;
  duration_seconds: number;
  url: string;
  cover: string;
  position: number;
  created_at: string;
  updated_at: string;
}

interface DeviceRow {
  id: string;
  name: string;
  software: string;
  kind: DeviceKind;
  image: string;
  position: number;
  created_at: string;
  updated_at: string;
}

interface ProjectRow {
  id: string;
  title: string;
  summary: string;
  tags_json: string;
  status: ProjectStatus;
  repo_url: string;
  live_url: string;
  featured: number;
  position: number;
  created_at: string;
  updated_at: string;
}

function mapPostRow(row: PostRow): BlogPostRecord {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    body: row.body,
    pubDate: row.pub_date,
    draft: row.draft === 1,
    readingTime: row.reading_time,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSongRow(row: SongRow): SongRecord {
  return {
    id: row.id,
    title: row.title,
    artist: row.artist,
    durationSeconds: row.duration_seconds,
    url: row.url,
    cover: row.cover,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapDeviceRow(row: DeviceRow): DeviceRecord {
  return {
    id: row.id,
    name: row.name,
    software: row.software,
    kind: row.kind,
    image: row.image,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapProjectRow(row: ProjectRow): ProjectRecord {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    tags: safeJsonParse<string[]>(row.tags_json, []),
    status: row.status,
    repoUrl: row.repo_url,
    liveUrl: row.live_url,
    featured: row.featured === 1,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const seededDatabases = new WeakSet<D1Database>();
const seedingPromises = new WeakMap<D1Database, Promise<void>>();
const metricsEnsuredDatabases = new WeakSet<D1Database>();
const metricsEnsurePromises = new WeakMap<D1Database, Promise<void>>();

function isMissingTableError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  if (/no such table/i.test(err.message)) return true;
  const cause = (err as { cause?: unknown }).cause;
  return cause instanceof Error && /no such table/i.test(cause.message);
}

const SITE_METRICS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS site_metrics (
    key TEXT PRIMARY KEY,
    value INTEGER NOT NULL DEFAULT 0 CHECK (value >= 0),
    updated_at TEXT NOT NULL
  )`;

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS site_profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    wordmark TEXT NOT NULL,
    description TEXT NOT NULL,
    footer_domain TEXT NOT NULL,
    avatar TEXT NOT NULL DEFAULT '',
    initials TEXT NOT NULL DEFAULT 'YN',
    greeting TEXT NOT NULL,
    bio TEXT NOT NULL,
    github_username TEXT NOT NULL DEFAULT '',
    home_music_count INTEGER NOT NULL DEFAULT 1,
    home_posts_count INTEGER NOT NULL DEFAULT 2,
    home_projects_count INTEGER NOT NULL DEFAULT 3,
    chips_json TEXT NOT NULL DEFAULT '[]',
    socials_json TEXT NOT NULL DEFAULT '[]',
    footer_links_json TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    body TEXT NOT NULL,
    pub_date TEXT NOT NULL,
    draft INTEGER NOT NULL DEFAULT 0,
    reading_time INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS idx_posts_pub_date ON posts (draft, pub_date DESC)',
  `CREATE TABLE IF NOT EXISTS songs (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    artist TEXT NOT NULL,
    duration_seconds INTEGER NOT NULL,
    url TEXT NOT NULL,
    cover TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS idx_songs_position ON songs (position ASC, created_at ASC)',
  `CREATE TABLE IF NOT EXISTS devices (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    software TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('phone', 'tablet', 'computer')),
    image TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS idx_devices_position ON devices (position ASC, created_at ASC)',
  `CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    tags_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'Active',
    repo_url TEXT NOT NULL DEFAULT '',
    live_url TEXT NOT NULL DEFAULT '',
    featured INTEGER NOT NULL DEFAULT 1,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS idx_projects_position ON projects (position ASC, created_at ASC)',
  SITE_METRICS_TABLE_SQL,
];

/**
 * Cloudflare D1-backed repository with automatic idempotent schema + initial seeding.
 */
export class D1PortfolioRepository implements PortfolioRepository {
  private seeded = false;

  constructor(private readonly db: D1Database) {}

  private async ensureSchema(): Promise<void> {
    for (const sql of SCHEMA_STATEMENTS) {
      await this.db.prepare(sql).run();
    }
  }

  private async ensureSeeded(): Promise<void> {
    if (this.seeded || seededDatabases.has(this.db)) {
      this.seeded = true;
      return;
    }

    const inFlight = seedingPromises.get(this.db);
    if (inFlight) {
      await inFlight;
      this.seeded = true;
      return;
    }

    const runSeed = this.seedDatabase().finally(() => {
      seedingPromises.delete(this.db);
    });
    seedingPromises.set(this.db, runSeed);
    await runSeed;
  }

  private async seedDatabase(): Promise<void> {
    let existing: { id: number } | null = null;
    try {
      existing = await this.db
        .prepare('SELECT id FROM site_profile WHERE id = 1')
        .first<{ id: number }>();
    } catch (err) {
      if (err instanceof Error && /no such table/i.test(err.message)) {
        await this.ensureSchema();
      } else {
        throw err;
      }
    }

    if (existing) {
      this.seeded = true;
      seededDatabases.add(this.db);
      return;
    }

    const now = new Date().toISOString();
    const statements: D1PreparedStatement[] = [];

    statements.push(
      this.db
        .prepare(
          `INSERT OR IGNORE INTO site_profile (
            id, wordmark, description, footer_domain, avatar, initials,
            greeting, bio, github_username, home_music_count, home_posts_count,
            home_projects_count, chips_json, socials_json, footer_links_json, updated_at
          ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          siteConfig.wordmark,
          siteConfig.description,
          siteConfig.footerDomain,
          siteConfig.avatar ?? '',
          siteConfig.initials,
          siteConfig.greeting,
          siteConfig.bio,
          siteConfig.githubUsername,
          siteConfig.homeMusicCount,
          siteConfig.homePostsCount,
          siteConfig.homeProjectsCount,
          JSON.stringify(siteConfig.chips),
          JSON.stringify(siteConfig.socials),
          JSON.stringify(siteConfig.footerLinks),
          now,
        ),
    );

    for (const post of seedBlogPosts) {
      statements.push(
        this.db
          .prepare(
            `INSERT OR IGNORE INTO posts (
              id, slug, title, description, body, pub_date, draft, reading_time, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            post.slug,
            post.slug,
            post.title,
            post.description,
            post.body,
            post.pubDate,
            post.draft ? 1 : 0,
            post.readingTime ?? null,
            now,
            now,
          ),
      );
    }

    siteConfig.songs.forEach((song, idx) => {
      statements.push(
        this.db
          .prepare(
            `INSERT OR IGNORE INTO songs (
              id, title, artist, duration_seconds, url, cover, position, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            song.id ?? `song-${idx + 1}`,
            song.title,
            song.artist,
            song.durationSeconds,
            song.url,
            song.cover ?? '',
            song.position ?? idx,
            now,
            now,
          ),
      );
    });

    siteConfig.devices.forEach((device, idx) => {
      statements.push(
        this.db
          .prepare(
            `INSERT OR IGNORE INTO devices (
              id, name, software, kind, image, position, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            device.id ?? `device-${idx + 1}`,
            device.name,
            device.software,
            device.kind,
            device.image ?? '',
            device.position ?? idx,
            now,
            now,
          ),
      );
    });

    siteConfig.projects.forEach((project, idx) => {
      statements.push(
        this.db
          .prepare(
            `INSERT OR IGNORE INTO projects (
              id, title, summary, tags_json, status, repo_url, live_url, featured, position, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            project.id ?? `project-${idx + 1}`,
            project.title,
            project.summary,
            JSON.stringify(project.tags),
            project.status,
            project.repoUrl ?? '',
            project.liveUrl ?? '',
            project.featured ? 1 : 0,
            project.position ?? idx,
            now,
            now,
          ),
      );
    });

    await this.db.batch(statements);
    this.seeded = true;
    seededDatabases.add(this.db);
  }

  async getProfile(options?: { includeLists?: boolean }): Promise<SiteConfig> {
    await this.ensureSeeded();
    const includeLists = options?.includeLists ?? true;
    const rowPromise = this.db
      .prepare('SELECT * FROM site_profile WHERE id = 1')
      .first<ProfileRow>();
    const [row, songs, devices, projects] = includeLists
      ? await Promise.all([rowPromise, this.listSongs(), this.listDevices(), this.listProjects()])
      : [await rowPromise, [], [], []];

    if (!row) {
      return cloneSiteConfigWithLists(
        siteConfig,
        includeLists ? songs : [],
        includeLists ? devices : [],
        includeLists ? projects : [],
      );
    }

    return cloneSiteConfigWithLists(
      {
        wordmark: row.wordmark,
        description: row.description,
        footerDomain: row.footer_domain,
        avatar: row.avatar || undefined,
        initials: row.initials,
        greeting: row.greeting,
        bio: row.bio,
        githubUsername: row.github_username,
        homeMusicCount: row.home_music_count,
        homePostsCount: row.home_posts_count,
        homeProjectsCount: row.home_projects_count,
        chips: safeJsonParse<InfoChip[]>(row.chips_json, [...siteConfig.chips]),
        socials: safeJsonParse<SocialLink[]>(row.socials_json, [...siteConfig.socials]),
        footerLinks: safeJsonParse<FooterLink[]>(row.footer_links_json, [...siteConfig.footerLinks]),
      },
      songs,
      devices,
      projects,
    );
  }

  async updateProfile(input: ProfileUpdateInput): Promise<SiteConfig> {
    await this.ensureSeeded();
    const now = new Date().toISOString();
    await this.db
      .prepare(
        `UPDATE site_profile SET
          wordmark = ?,
          description = ?,
          footer_domain = ?,
          avatar = ?,
          initials = ?,
          greeting = ?,
          bio = ?,
          github_username = ?,
          home_music_count = ?,
          home_posts_count = ?,
          home_projects_count = ?,
          chips_json = ?,
          socials_json = ?,
          footer_links_json = ?,
          updated_at = ?
        WHERE id = 1`,
      )
      .bind(
        input.wordmark,
        input.description,
        input.footerDomain,
        input.avatar ?? '',
        input.initials,
        input.greeting,
        input.bio,
        input.githubUsername,
        input.homeMusicCount,
        input.homePostsCount,
        input.homeProjectsCount,
        JSON.stringify(input.chips),
        JSON.stringify(input.socials),
        JSON.stringify(input.footerLinks),
        now,
      )
      .run();

    return this.getProfile();
  }

  async listPosts(options?: { includeDrafts?: boolean }): Promise<BlogPostRecord[]> {
    await this.ensureSeeded();
    const includeDrafts = options?.includeDrafts ?? false;
    const sql = includeDrafts
      ? 'SELECT * FROM posts ORDER BY pub_date DESC, slug ASC'
      : 'SELECT * FROM posts WHERE draft = 0 ORDER BY pub_date DESC, slug ASC';
    const res = await this.db.prepare(sql).all<PostRow>();
    return (res.results ?? []).map(mapPostRow);
  }

  async getPostBySlug(
    slug: string,
    options?: { includeDrafts?: boolean },
  ): Promise<BlogPostRecord | null> {
    await this.ensureSeeded();
    const includeDrafts = options?.includeDrafts ?? false;
    const row = includeDrafts
      ? await this.db.prepare('SELECT * FROM posts WHERE slug = ?').bind(slug).first<PostRow>()
      : await this.db
          .prepare('SELECT * FROM posts WHERE slug = ? AND draft = 0')
          .bind(slug)
          .first<PostRow>();
    return row ? mapPostRow(row) : null;
  }

  async createPost(input: PostCreateInput): Promise<BlogPostRecord> {
    await this.ensureSeeded();
    const slug = resolveUniqueSlug(input.slug, input.title);
    const existing = await this.db
      .prepare('SELECT slug FROM posts WHERE slug = ?')
      .bind(slug)
      .first<{ slug: string }>();
    if (existing) {
      throw new ConflictError(`A post with slug "${slug}" already exists`);
    }

    const now = new Date().toISOString();
    const id = generateId();
    const pubDate = input.pubDate ?? todayIsoDate();

    try {
      await this.db
        .prepare(
          `INSERT INTO posts (
            id, slug, title, description, body, pub_date, draft, reading_time, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          id,
          slug,
          input.title,
          input.description,
          input.body,
          pubDate,
          input.draft ? 1 : 0,
          input.readingTime ?? null,
          now,
          now,
        )
        .run();
    } catch (err) {
      if (err instanceof Error && /UNIQUE constraint failed/i.test(err.message)) {
        throw new ConflictError(`A post with slug "${slug}" already exists`);
      }
      throw err;
    }

    const created = await this.getPostBySlug(slug, { includeDrafts: true });
    if (!created) {
      throw new Error('Failed to load newly created post');
    }
    return created;
  }

  async updatePost(slug: string, input: PostUpdateInput): Promise<BlogPostRecord | null> {
    await this.ensureSeeded();
    const existing = await this.getPostBySlug(slug, { includeDrafts: true });
    if (!existing) {
      return null;
    }

    const nextSlug = input.slug ? slugify(input.slug) : existing.slug;
    if (!nextSlug) {
      throw new ConflictError('Invalid post slug');
    }
    if (nextSlug !== existing.slug) {
      const collision = await this.db
        .prepare('SELECT slug FROM posts WHERE slug = ?')
        .bind(nextSlug)
        .first<{ slug: string }>();
      if (collision) {
        throw new ConflictError(`A post with slug "${nextSlug}" already exists`);
      }
    }

    const now = new Date().toISOString();
    try {
      await this.db
        .prepare(
          `UPDATE posts SET
            slug = ?,
            title = ?,
            description = ?,
            body = ?,
            pub_date = ?,
            draft = ?,
            reading_time = ?,
            updated_at = ?
          WHERE slug = ?`,
        )
        .bind(
          nextSlug,
          input.title ?? existing.title,
          input.description ?? existing.description,
          input.body ?? existing.body,
          input.pubDate ?? existing.pubDate,
          (input.draft ?? existing.draft) ? 1 : 0,
          input.readingTime !== undefined ? input.readingTime : existing.readingTime,
          now,
          slug,
        )
        .run();
    } catch (err) {
      if (err instanceof Error && /UNIQUE constraint failed/i.test(err.message)) {
        throw new ConflictError(`A post with slug "${nextSlug}" already exists`);
      }
      throw err;
    }

    return this.getPostBySlug(nextSlug, { includeDrafts: true });
  }

  async deletePost(slug: string): Promise<boolean> {
    await this.ensureSeeded();
    const res = await this.db.prepare('DELETE FROM posts WHERE slug = ?').bind(slug).run();
    return (res.meta?.changes ?? 0) > 0;
  }

  async listSongs(): Promise<SongRecord[]> {
    await this.ensureSeeded();
    const res = await this.db
      .prepare('SELECT * FROM songs ORDER BY position ASC, created_at ASC')
      .all<SongRow>();
    return (res.results ?? []).map(mapSongRow);
  }

  async createSong(input: SongInput): Promise<SongRecord> {
    await this.ensureSeeded();
    const now = new Date().toISOString();
    const id = generateId();
    const current = await this.listSongs();
    const position = input.position ?? current.length;

    await this.db
      .prepare(
        `INSERT INTO songs (
          id, title, artist, duration_seconds, url, cover, position, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        input.title,
        input.artist,
        input.durationSeconds,
        input.url,
        input.cover ?? '',
        position,
        now,
        now,
      )
      .run();

    const row = await this.db.prepare('SELECT * FROM songs WHERE id = ?').bind(id).first<SongRow>();
    if (!row) throw new Error('Failed to load newly created song');
    return mapSongRow(row);
  }

  async updateSong(id: string, input: Partial<SongInput>): Promise<SongRecord | null> {
    await this.ensureSeeded();
    const existing = await this.db.prepare('SELECT * FROM songs WHERE id = ?').bind(id).first<SongRow>();
    if (!existing) return null;

    const now = new Date().toISOString();
    await this.db
      .prepare(
        `UPDATE songs SET
          title = ?,
          artist = ?,
          duration_seconds = ?,
          url = ?,
          cover = ?,
          position = ?,
          updated_at = ?
        WHERE id = ?`,
      )
      .bind(
        input.title ?? existing.title,
        input.artist ?? existing.artist,
        input.durationSeconds ?? existing.duration_seconds,
        input.url ?? existing.url,
        input.cover !== undefined ? input.cover : existing.cover,
        input.position ?? existing.position,
        now,
        id,
      )
      .run();

    const updated = await this.db.prepare('SELECT * FROM songs WHERE id = ?').bind(id).first<SongRow>();
    return updated ? mapSongRow(updated) : null;
  }

  async deleteSong(id: string): Promise<boolean> {
    await this.ensureSeeded();
    const res = await this.db.prepare('DELETE FROM songs WHERE id = ?').bind(id).run();
    return (res.meta?.changes ?? 0) > 0;
  }

  async listDevices(): Promise<DeviceRecord[]> {
    await this.ensureSeeded();
    const res = await this.db
      .prepare('SELECT * FROM devices ORDER BY position ASC, created_at ASC')
      .all<DeviceRow>();
    return (res.results ?? []).map(mapDeviceRow);
  }

  async createDevice(input: DeviceInput): Promise<DeviceRecord> {
    await this.ensureSeeded();
    const now = new Date().toISOString();
    const id = generateId();
    const current = await this.listDevices();
    const position = input.position ?? current.length;

    await this.db
      .prepare(
        `INSERT INTO devices (
          id, name, software, kind, image, position, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(id, input.name, input.software, input.kind, input.image ?? '', position, now, now)
      .run();

    const row = await this.db
      .prepare('SELECT * FROM devices WHERE id = ?')
      .bind(id)
      .first<DeviceRow>();
    if (!row) throw new Error('Failed to load newly created device');
    return mapDeviceRow(row);
  }

  async updateDevice(id: string, input: Partial<DeviceInput>): Promise<DeviceRecord | null> {
    await this.ensureSeeded();
    const existing = await this.db
      .prepare('SELECT * FROM devices WHERE id = ?')
      .bind(id)
      .first<DeviceRow>();
    if (!existing) return null;

    const now = new Date().toISOString();
    await this.db
      .prepare(
        `UPDATE devices SET
          name = ?,
          software = ?,
          kind = ?,
          image = ?,
          position = ?,
          updated_at = ?
        WHERE id = ?`,
      )
      .bind(
        input.name ?? existing.name,
        input.software ?? existing.software,
        input.kind ?? existing.kind,
        input.image !== undefined ? input.image : existing.image,
        input.position ?? existing.position,
        now,
        id,
      )
      .run();

    const updated = await this.db
      .prepare('SELECT * FROM devices WHERE id = ?')
      .bind(id)
      .first<DeviceRow>();
    return updated ? mapDeviceRow(updated) : null;
  }

  async deleteDevice(id: string): Promise<boolean> {
    await this.ensureSeeded();
    const res = await this.db.prepare('DELETE FROM devices WHERE id = ?').bind(id).run();
    return (res.meta?.changes ?? 0) > 0;
  }

  async listProjects(options?: { featuredOnly?: boolean }): Promise<ProjectRecord[]> {
    await this.ensureSeeded();
    const sql = options?.featuredOnly
      ? 'SELECT * FROM projects WHERE featured = 1 ORDER BY position ASC, created_at ASC'
      : 'SELECT * FROM projects ORDER BY position ASC, created_at ASC';
    const res = await this.db.prepare(sql).all<ProjectRow>();
    return (res.results ?? []).map(mapProjectRow);
  }

  async createProject(input: ProjectInput): Promise<ProjectRecord> {
    await this.ensureSeeded();
    const now = new Date().toISOString();
    const id = generateId();
    const current = await this.listProjects();
    const position = input.position ?? current.length;

    await this.db
      .prepare(
        `INSERT INTO projects (
          id, title, summary, tags_json, status, repo_url, live_url, featured, position, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        input.title,
        input.summary,
        JSON.stringify(input.tags),
        input.status,
        input.repoUrl ?? '',
        input.liveUrl ?? '',
        input.featured ? 1 : 0,
        position,
        now,
        now,
      )
      .run();

    const row = await this.db
      .prepare('SELECT * FROM projects WHERE id = ?')
      .bind(id)
      .first<ProjectRow>();
    if (!row) throw new Error('Failed to load newly created project');
    return mapProjectRow(row);
  }

  async updateProject(id: string, input: Partial<ProjectInput>): Promise<ProjectRecord | null> {
    await this.ensureSeeded();
    const existing = await this.db
      .prepare('SELECT * FROM projects WHERE id = ?')
      .bind(id)
      .first<ProjectRow>();
    if (!existing) return null;

    const now = new Date().toISOString();
    await this.db
      .prepare(
        `UPDATE projects SET
          title = ?,
          summary = ?,
          tags_json = ?,
          status = ?,
          repo_url = ?,
          live_url = ?,
          featured = ?,
          position = ?,
          updated_at = ?
        WHERE id = ?`,
      )
      .bind(
        input.title ?? existing.title,
        input.summary ?? existing.summary,
        input.tags ? JSON.stringify(input.tags) : existing.tags_json,
        input.status ?? existing.status,
        input.repoUrl !== undefined ? input.repoUrl : existing.repo_url,
        input.liveUrl !== undefined ? input.liveUrl : existing.live_url,
        input.featured !== undefined ? (input.featured ? 1 : 0) : existing.featured,
        input.position ?? existing.position,
        now,
        id,
      )
      .run();

    const updated = await this.db
      .prepare('SELECT * FROM projects WHERE id = ?')
      .bind(id)
      .first<ProjectRow>();
    return updated ? mapProjectRow(updated) : null;
  }

  async deleteProject(id: string): Promise<boolean> {
    await this.ensureSeeded();
    const res = await this.db.prepare('DELETE FROM projects WHERE id = ?').bind(id).run();
    return (res.meta?.changes ?? 0) > 0;
  }

  private async ensureMetricsSchema(): Promise<void> {
    if (metricsEnsuredDatabases.has(this.db)) {
      return;
    }

    const inFlight = metricsEnsurePromises.get(this.db);
    if (inFlight) {
      await inFlight;
      return;
    }

    const runEnsure = (async () => {
      await this.db.prepare(SITE_METRICS_TABLE_SQL).run();
      await this.db
        .prepare(
          `INSERT OR IGNORE INTO site_metrics (key, value, updated_at)
           VALUES ('total_views', 0, ?)`,
        )
        .bind('1970-01-01T00:00:00.000Z')
        .run();
      metricsEnsuredDatabases.add(this.db);
    })().finally(() => {
      metricsEnsurePromises.delete(this.db);
    });

    metricsEnsurePromises.set(this.db, runEnsure);
    await runEnsure;
  }

  async getTotalViews(): Promise<number> {
    const readCount = async (): Promise<number> => {
      const row = await this.db
        .prepare('SELECT value FROM site_metrics WHERE key = ?')
        .bind('total_views')
        .first<{ value: number }>();
      return typeof row?.value === 'number' ? row.value : 0;
    };

    try {
      return await readCount();
    } catch (err) {
      if (isMissingTableError(err)) {
        await this.ensureMetricsSchema();
        return await readCount();
      }
      throw err;
    }
  }

  async incrementTotalViews(): Promise<number> {
    const now = new Date().toISOString();
    const runIncrement = async (): Promise<number> => {
      const row = await this.db
        .prepare(
          `INSERT INTO site_metrics (key, value, updated_at)
           VALUES ('total_views', 1, ?)
           ON CONFLICT(key) DO UPDATE SET
             value = site_metrics.value + 1,
             updated_at = excluded.updated_at
           RETURNING value`,
        )
        .bind(now)
        .first<{ value: number }>();
      if (typeof row?.value === 'number') {
        return row.value;
      }
      return this.getTotalViews();
    };

    try {
      return await runIncrement();
    } catch (err) {
      if (isMissingTableError(err)) {
        await this.ensureMetricsSchema();
        return await runIncrement();
      }
      throw err;
    }
  }
}

/**
 * In-memory repository seeded from `siteConfig` and `seedBlogPosts`.
 * Used for unit/integration tests and as a fallback when D1 is unavailable.
 */
export class MemoryPortfolioRepository implements PortfolioRepository {
  private profileBase: Omit<SiteConfig, 'songs' | 'devices' | 'projects'>;
  private posts: BlogPostRecord[];
  private songs: SongRecord[];
  private devices: DeviceRecord[];
  private projects: ProjectRecord[];
  private totalViews = 0;

  constructor() {
    const now = new Date().toISOString();
    this.profileBase = {
      wordmark: siteConfig.wordmark,
      description: siteConfig.description,
      footerDomain: siteConfig.footerDomain,
      avatar: siteConfig.avatar,
      initials: siteConfig.initials,
      greeting: siteConfig.greeting,
      bio: siteConfig.bio,
      chips: siteConfig.chips.map((c) => ({ ...c })),
      socials: siteConfig.socials.map((s) => ({ ...s })),
      githubUsername: siteConfig.githubUsername,
      homeMusicCount: siteConfig.homeMusicCount,
      homePostsCount: siteConfig.homePostsCount,
      homeProjectsCount: siteConfig.homeProjectsCount,
      footerLinks: siteConfig.footerLinks.map((f) => ({ ...f })),
    };

    this.posts = seedBlogPosts.map((post) => ({
      id: post.slug,
      slug: post.slug,
      title: post.title,
      description: post.description,
      body: post.body,
      pubDate: post.pubDate,
      draft: post.draft,
      readingTime: post.readingTime ?? null,
      createdAt: now,
      updatedAt: now,
    }));

    this.songs = siteConfig.songs.map((song, idx) => ({
      id: song.id ?? `song-${idx + 1}`,
      title: song.title,
      artist: song.artist,
      durationSeconds: song.durationSeconds,
      url: song.url,
      cover: song.cover ?? '',
      position: song.position ?? idx,
      createdAt: now,
      updatedAt: now,
    }));

    this.devices = siteConfig.devices.map((device, idx) => ({
      id: device.id ?? `device-${idx + 1}`,
      name: device.name,
      software: device.software,
      kind: device.kind,
      image: device.image ?? '',
      position: device.position ?? idx,
      createdAt: now,
      updatedAt: now,
    }));

    this.projects = siteConfig.projects.map((project, idx) => ({
      id: project.id ?? `project-${idx + 1}`,
      title: project.title,
      summary: project.summary,
      tags: [...project.tags],
      status: project.status,
      repoUrl: project.repoUrl ?? '',
      liveUrl: project.liveUrl ?? '',
      featured: project.featured,
      position: project.position ?? idx,
      createdAt: now,
      updatedAt: now,
    }));
  }

  async getProfile(options?: { includeLists?: boolean }): Promise<SiteConfig> {
    const includeLists = options?.includeLists ?? true;
    if (!includeLists) {
      return cloneSiteConfigWithLists(this.profileBase, [], [], []);
    }
    const [songs, devices, projects] = await Promise.all([
      this.listSongs(),
      this.listDevices(),
      this.listProjects(),
    ]);
    return cloneSiteConfigWithLists(this.profileBase, songs, devices, projects);
  }

  async updateProfile(input: ProfileUpdateInput): Promise<SiteConfig> {
    this.profileBase = {
      wordmark: input.wordmark,
      description: input.description,
      footerDomain: input.footerDomain,
      avatar: input.avatar || undefined,
      initials: input.initials,
      greeting: input.greeting,
      bio: input.bio,
      githubUsername: input.githubUsername,
      homeMusicCount: input.homeMusicCount,
      homePostsCount: input.homePostsCount,
      homeProjectsCount: input.homeProjectsCount,
      chips: input.chips.map((c) => ({ ...c })),
      socials: input.socials.map((s) => ({ ...s })),
      footerLinks: input.footerLinks.map((f) => ({ ...f })),
    };
    return this.getProfile();
  }

  async listPosts(options?: { includeDrafts?: boolean }): Promise<BlogPostRecord[]> {
    const includeDrafts = options?.includeDrafts ?? false;
    return this.posts
      .filter((p) => includeDrafts || !p.draft)
      .slice()
      .sort((a, b) => b.pubDate.localeCompare(a.pubDate) || a.slug.localeCompare(b.slug))
      .map((p) => ({ ...p }));
  }

  async getPostBySlug(
    slug: string,
    options?: { includeDrafts?: boolean },
  ): Promise<BlogPostRecord | null> {
    const includeDrafts = options?.includeDrafts ?? false;
    const found = this.posts.find((p) => p.slug === slug && (includeDrafts || !p.draft));
    return found ? { ...found } : null;
  }

  async createPost(input: PostCreateInput): Promise<BlogPostRecord> {
    const slug = resolveUniqueSlug(input.slug, input.title);
    if (this.posts.some((p) => p.slug === slug)) {
      throw new ConflictError(`A post with slug "${slug}" already exists`);
    }
    const now = new Date().toISOString();
    const created: BlogPostRecord = {
      id: generateId(),
      slug,
      title: input.title,
      description: input.description,
      body: input.body,
      pubDate: input.pubDate ?? todayIsoDate(),
      draft: input.draft,
      readingTime: input.readingTime ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.posts = [...this.posts, created];
    return { ...created };
  }

  async updatePost(slug: string, input: PostUpdateInput): Promise<BlogPostRecord | null> {
    const idx = this.posts.findIndex((p) => p.slug === slug);
    if (idx === -1) return null;
    const existing = this.posts[idx];
    const nextSlug = input.slug ? slugify(input.slug) : existing.slug;
    if (!nextSlug) {
      throw new ConflictError('Invalid post slug');
    }
    if (nextSlug !== existing.slug && this.posts.some((p) => p.slug === nextSlug)) {
      throw new ConflictError(`A post with slug "${nextSlug}" already exists`);
    }
    const updated: BlogPostRecord = {
      ...existing,
      slug: nextSlug,
      title: input.title ?? existing.title,
      description: input.description ?? existing.description,
      body: input.body ?? existing.body,
      pubDate: input.pubDate ?? existing.pubDate,
      draft: input.draft ?? existing.draft,
      readingTime: input.readingTime !== undefined ? input.readingTime : existing.readingTime,
      updatedAt: new Date().toISOString(),
    };
    this.posts = this.posts.map((p, i) => (i === idx ? updated : p));
    return { ...updated };
  }

  async deletePost(slug: string): Promise<boolean> {
    const before = this.posts.length;
    this.posts = this.posts.filter((p) => p.slug !== slug);
    return this.posts.length < before;
  }

  async listSongs(): Promise<SongRecord[]> {
    return this.songs
      .slice()
      .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt))
      .map((s) => ({ ...s }));
  }

  async createSong(input: SongInput): Promise<SongRecord> {
    const now = new Date().toISOString();
    const created: SongRecord = {
      id: generateId(),
      title: input.title,
      artist: input.artist,
      durationSeconds: input.durationSeconds,
      url: input.url,
      cover: input.cover ?? '',
      position: input.position ?? this.songs.length,
      createdAt: now,
      updatedAt: now,
    };
    this.songs = [...this.songs, created];
    return { ...created };
  }

  async updateSong(id: string, input: Partial<SongInput>): Promise<SongRecord | null> {
    const idx = this.songs.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    const existing = this.songs[idx];
    const updated: SongRecord = {
      ...existing,
      title: input.title ?? existing.title,
      artist: input.artist ?? existing.artist,
      durationSeconds: input.durationSeconds ?? existing.durationSeconds,
      url: input.url ?? existing.url,
      cover: input.cover !== undefined ? input.cover : existing.cover,
      position: input.position ?? existing.position,
      updatedAt: new Date().toISOString(),
    };
    this.songs = this.songs.map((s, i) => (i === idx ? updated : s));
    return { ...updated };
  }

  async deleteSong(id: string): Promise<boolean> {
    const before = this.songs.length;
    this.songs = this.songs.filter((s) => s.id !== id);
    return this.songs.length < before;
  }

  async listDevices(): Promise<DeviceRecord[]> {
    return this.devices
      .slice()
      .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt))
      .map((d) => ({ ...d }));
  }

  async createDevice(input: DeviceInput): Promise<DeviceRecord> {
    const now = new Date().toISOString();
    const created: DeviceRecord = {
      id: generateId(),
      name: input.name,
      software: input.software,
      kind: input.kind,
      image: input.image ?? '',
      position: input.position ?? this.devices.length,
      createdAt: now,
      updatedAt: now,
    };
    this.devices = [...this.devices, created];
    return { ...created };
  }

  async updateDevice(id: string, input: Partial<DeviceInput>): Promise<DeviceRecord | null> {
    const idx = this.devices.findIndex((d) => d.id === id);
    if (idx === -1) return null;
    const existing = this.devices[idx];
    const updated: DeviceRecord = {
      ...existing,
      name: input.name ?? existing.name,
      software: input.software ?? existing.software,
      kind: input.kind ?? existing.kind,
      image: input.image !== undefined ? input.image : existing.image,
      position: input.position ?? existing.position,
      updatedAt: new Date().toISOString(),
    };
    this.devices = this.devices.map((d, i) => (i === idx ? updated : d));
    return { ...updated };
  }

  async deleteDevice(id: string): Promise<boolean> {
    const before = this.devices.length;
    this.devices = this.devices.filter((d) => d.id !== id);
    return this.devices.length < before;
  }

  async listProjects(options?: { featuredOnly?: boolean }): Promise<ProjectRecord[]> {
    return this.projects
      .filter((p) => !options?.featuredOnly || p.featured)
      .slice()
      .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt))
      .map((p) => ({ ...p, tags: [...p.tags] }));
  }

  async createProject(input: ProjectInput): Promise<ProjectRecord> {
    const now = new Date().toISOString();
    const created: ProjectRecord = {
      id: generateId(),
      title: input.title,
      summary: input.summary,
      tags: [...input.tags],
      status: input.status,
      repoUrl: input.repoUrl ?? '',
      liveUrl: input.liveUrl ?? '',
      featured: input.featured,
      position: input.position ?? this.projects.length,
      createdAt: now,
      updatedAt: now,
    };
    this.projects = [...this.projects, created];
    return { ...created, tags: [...created.tags] };
  }

  async updateProject(id: string, input: Partial<ProjectInput>): Promise<ProjectRecord | null> {
    const idx = this.projects.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const existing = this.projects[idx];
    const updated: ProjectRecord = {
      ...existing,
      title: input.title ?? existing.title,
      summary: input.summary ?? existing.summary,
      tags: input.tags ? [...input.tags] : [...existing.tags],
      status: input.status ?? existing.status,
      repoUrl: input.repoUrl !== undefined ? input.repoUrl : existing.repoUrl,
      liveUrl: input.liveUrl !== undefined ? input.liveUrl : existing.liveUrl,
      featured: input.featured ?? existing.featured,
      position: input.position ?? existing.position,
      updatedAt: new Date().toISOString(),
    };
    this.projects = this.projects.map((p, i) => (i === idx ? updated : p));
    return { ...updated, tags: [...updated.tags] };
  }

  async deleteProject(id: string): Promise<boolean> {
    const before = this.projects.length;
    this.projects = this.projects.filter((p) => p.id !== id);
    return this.projects.length < before;
  }

  async getTotalViews(): Promise<number> {
    return this.totalViews;
  }

  async incrementTotalViews(): Promise<number> {
    this.totalViews += 1;
    return this.totalViews;
  }
}
