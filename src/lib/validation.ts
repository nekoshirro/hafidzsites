import { z } from 'zod';
import type { DeviceKind, ProjectStatus, SocialPlatform } from '../data/site';
export { parseDurationInput } from './format';

const SOCIAL_PLATFORMS: readonly [SocialPlatform, ...SocialPlatform[]] = [
  'github',
  'gitlab',
  'codeberg',
  'instagram',
  'telegram',
  'discord',
  'x',
  'linkedin',
  'email',
];

const DEVICE_KINDS: readonly [DeviceKind, ...DeviceKind[]] = ['phone', 'tablet', 'computer'];

const PROJECT_STATUSES: readonly [ProjectStatus, ...ProjectStatus[]] = [
  'Active',
  'Shipped',
  'WIP',
  'Archived',
  'Deprecated',
];

/**
 * Validates that a URL is safe for navigation or media (http:, https:, or app-relative /).
 * Rejects protocol-relative URLs (//...) and unsafe schemes like javascript: or data:.
 */
export function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function isSafeHttpOrRelativeUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || hasControlChar(trimmed)) return false;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.startsWith('/\\') && !trimmed.includes('\\');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Validates URLs used in social or footer links (also allows mailto:).
 */
export function isSafeLinkUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('mailto:')) {
    return trimmed.length > 'mailto:'.length && !/[\r\n\s]/.test(trimmed);
  }
  return isSafeHttpOrRelativeUrl(trimmed);
}

const optionalUrlSchema = z
  .string()
  .trim()
  .max(1024)
  .refine((val) => val === '' || isSafeHttpOrRelativeUrl(val), {
    message: 'Must be an http(s) URL or a site-relative path starting with /',
  });

const requiredHttpUrlSchema = z
  .string()
  .trim()
  .min(1, 'URL is required')
  .max(1024)
  .refine((val) => isSafeHttpOrRelativeUrl(val), {
    message: 'Must be an http(s) URL or a site-relative path starting with /',
  });

const requiredLinkUrlSchema = z
  .string()
  .trim()
  .min(1, 'Link URL is required')
  .max(1024)
  .refine((val) => isSafeLinkUrl(val), {
    message: 'Must be an http(s), mailto:, or site-relative URL',
  });

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export const slugSchema = z
  .string()
  .trim()
  .min(1, 'Slug is required')
  .max(80, 'Slug is too long')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may contain only lowercase letters, numbers, and hyphens');

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required').max(100),
  password: z.string().min(1, 'Password is required').max(256),
});

export const chipSchema = z.object({
  icon: z
    .string()
    .trim()
    .min(1, 'Icon name is required')
    .max(64)
    .regex(/^[a-z0-9_]+$/, 'Material Symbol name must be lowercase alphanumeric/underscores'),
  srLabel: z.string().trim().min(1, 'Label is required').max(40),
  text: z.string().trim().min(1, 'Text is required').max(120),
});

export const socialLinkSchema = z.object({
  platform: z.enum(SOCIAL_PLATFORMS),
  label: z.string().trim().min(1, 'Label is required').max(40),
  href: requiredLinkUrlSchema,
  external: z.boolean().optional(),
});

export const footerLinkSchema = z.object({
  label: z.string().trim().min(1).max(40),
  href: requiredLinkUrlSchema,
  external: z.boolean().optional(),
  relMe: z.boolean().optional(),
});

export const profileUpdateSchema = z.object({
  wordmark: z.string().trim().min(1, 'Name / wordmark is required').max(80),
  description: z.string().trim().min(1, 'Description is required').max(300),
  footerDomain: z.string().trim().min(1, 'Footer domain is required').max(100),
  avatar: optionalUrlSchema.optional().default(''),
  initials: z.string().trim().min(1, 'Initials are required').max(4),
  greeting: z.string().trim().min(1, 'Greeting is required').max(120),
  bio: z.string().trim().min(1, 'Bio is required').max(500),
  githubUsername: z
    .string()
    .trim()
    .max(39)
    .regex(/^(|[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?)$/, 'Invalid GitHub username')
    .default(''),
  homeMusicCount: z.number().int().min(0).max(20).default(1),
  homePostsCount: z.number().int().min(0).max(20).default(2),
  homeProjectsCount: z.number().int().min(0).max(20).default(3),
  chips: z.array(chipSchema).max(12),
  socials: z.array(socialLinkSchema).max(12),
  footerLinks: z.array(footerLinkSchema).max(12),
});

const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine((val) => {
    const [y, m, d] = val.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return (
      dt.getUTCFullYear() === y &&
      dt.getUTCMonth() === m - 1 &&
      dt.getUTCDate() === d
    );
  }, 'Invalid calendar date');

export const postCreateSchema = z.object({
  slug: slugSchema.optional(),
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().trim().max(400).default(''),
  body: z.string().max(100000).default(''),
  pubDate: isoDateSchema.optional(),
  draft: z.boolean().default(false),
  readingTime: z.number().int().positive().max(240).nullable().optional(),
});

export const postUpdateSchema = z.object({
  slug: slugSchema.optional(),
  title: z.string().trim().min(1, 'Title is required').max(200).optional(),
  description: z.string().trim().max(400).optional(),
  body: z.string().max(100000).optional(),
  pubDate: isoDateSchema.optional(),
  draft: z.boolean().optional(),
  readingTime: z.number().int().positive().max(240).nullable().optional(),
});

export const songSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(160),
  artist: z.string().trim().min(1, 'Artist is required').max(160),
  durationSeconds: z.number().int().min(0).max(86400),
  url: requiredHttpUrlSchema,
  cover: optionalUrlSchema.optional().default(''),
  position: z.number().int().min(0).max(10000).optional(),
});

export const songUpdateSchema = songSchema.partial();

export const deviceSchema = z.object({
  name: z.string().trim().min(1, 'Device name is required').max(120),
  software: z.string().trim().min(1, 'Software/OS is required').max(120),
  kind: z.enum(DEVICE_KINDS),
  image: optionalUrlSchema.optional().default(''),
  position: z.number().int().min(0).max(10000).optional(),
});

export const deviceUpdateSchema = deviceSchema.partial();

export const projectSchema = z.object({
  title: z.string().trim().min(1, 'Project title is required').max(140),
  summary: z.string().trim().min(1, 'Summary is required').max(400),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).default([]),
  status: z.enum(PROJECT_STATUSES).default('Active'),
  repoUrl: optionalUrlSchema.optional().default(''),
  liveUrl: optionalUrlSchema.optional().default(''),
  featured: z.boolean().default(true),
  position: z.number().int().min(0).max(10000).optional(),
});

export const projectUpdateSchema = projectSchema.partial();

export const previewSchema = z.object({
  markdown: z.string().max(100000),
});
