import { describe, expect, it } from 'vitest';
import {
  deviceSchema,
  isSafeHttpOrRelativeUrl,
  isSafeLinkUrl,
  postCreateSchema,
  profileUpdateSchema,
  projectSchema,
  slugify,
  songSchema,
} from '../src/lib/validation';

describe('URL and slug helpers', () => {
  it('validates safe URLs and rejects dangerous schemes', () => {
    expect(isSafeHttpOrRelativeUrl('https://example.com/path')).toBe(true);
    expect(isSafeHttpOrRelativeUrl('http://localhost:4321')).toBe(true);
    expect(isSafeHttpOrRelativeUrl('/images/avatar.svg')).toBe(true);

    expect(isSafeHttpOrRelativeUrl('//evil.com')).toBe(false);
    expect(isSafeHttpOrRelativeUrl('/\\evil.com')).toBe(false);
    expect(isSafeHttpOrRelativeUrl('/path\\evil')).toBe(false);
    expect(isSafeHttpOrRelativeUrl('https://example.com/a\nb')).toBe(false);
    expect(isSafeHttpOrRelativeUrl('/bad\x00path')).toBe(false);
    expect(isSafeHttpOrRelativeUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpOrRelativeUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeHttpOrRelativeUrl('')).toBe(false);

    expect(isSafeLinkUrl('mailto:hello@example.com')).toBe(true);
    expect(isSafeLinkUrl('mailto:')).toBe(false);
    expect(isSafeLinkUrl('javascript:alert(1)')).toBe(false);
  });

  it('slugifies titles cleanly', () => {
    expect(slugify('Hello, World! 2026')).toBe('hello-world-2026');
    expect(slugify('  Fewer things, finished  ')).toBe('fewer-things-finished');
    expect(slugify('___')).toBe('');
  });
});

describe('Zod validation schemas', () => {
  it('accepts valid post, song, device, project, and profile inputs', () => {
    expect(
      postCreateSchema.parse({
        title: 'My New Note',
        description: 'Notes on systems',
        body: '# Heading',
        pubDate: '2026-11-15',
        draft: false,
      }).title,
    ).toBe('My New Note');

    expect(
      songSchema.parse({
        title: 'Postcard',
        artist: 'amies',
        durationSeconds: 147,
        url: 'https://open.spotify.com/track/123',
      }).durationSeconds,
    ).toBe(147);

    expect(
      deviceSchema.parse({
        name: 'Pixel 7',
        software: 'Android 16',
        kind: 'phone',
      }).kind,
    ).toBe('phone');

    expect(
      projectSchema.parse({
        title: 'Portfolio',
        summary: 'Edge portfolio',
        tags: ['Astro', 'D1'],
        status: 'Active',
        featured: true,
      }).status,
    ).toBe('Active');

    expect(
      projectSchema.parse({
        title: 'Legacy Tree',
        summary: 'Deprecated tree',
        tags: ['Android'],
        status: 'Deprecated',
        featured: false,
      }).status,
    ).toBe('Deprecated');

    expect(
      profileUpdateSchema.parse({
        wordmark: 'Hafidz',
        description: 'Builder',
        footerDomain: 'example.dev',
        avatar: '/images/avatar.svg',
        initials: 'HM',
        greeting: 'Hi there.',
        bio: 'Developer.',
        githubUsername: 'hafidz',
        homeMusicCount: 1,
        homePostsCount: 2,
        homeProjectsCount: 3,
        chips: [{ icon: 'location_on', srLabel: 'Location', text: 'Indonesia' }],
        socials: [
          { platform: 'github', label: 'GitHub', href: 'https://github.com/hafidz' },
          { platform: 'codeberg', label: 'Codeberg', href: 'https://codeberg.org/hafidz' },
        ],
        footerLinks: [{ label: 'Email', href: 'mailto:hi@example.dev' }],
      }).wordmark,
    ).toBe('Hafidz');
  });

  it('rejects invalid URLs, invalid GitHub usernames, and invalid device kinds', () => {
    expect(() =>
      songSchema.parse({
        title: 'Bad',
        artist: 'XSS',
        durationSeconds: 10,
        url: 'javascript:alert(1)',
      }),
    ).toThrow();

    expect(() =>
      deviceSchema.parse({
        name: 'Watch',
        software: 'WearOS',
        kind: 'watch',
      }),
    ).toThrow();

    expect(() =>
      profileUpdateSchema.parse({
        wordmark: 'Name',
        description: 'Desc',
        footerDomain: 'ex.dev',
        initials: 'NN',
        greeting: 'Hi',
        bio: 'Bio',
        githubUsername: '-bad-username-',
        chips: [],
        socials: [],
        footerLinks: [],
      }),
    ).toThrow();
    expect(() =>
      postCreateSchema.parse({
        title: 'Bad Date',
        pubDate: '2026-02-30',
        draft: false,
      }),
    ).toThrow();

    expect(() =>
      postCreateSchema.parse({
        title: 'Bad Month',
        pubDate: '2026-13-01',
        draft: false,
      }),
    ).toThrow();

    expect(
      postCreateSchema.parse({
        title: 'Leap Day',
        pubDate: '2024-02-29',
        draft: false,
      }).pubDate,
    ).toBe('2024-02-29');
  });
});
