import { describe, expect, it } from 'vitest';
import {
  estimateReadingTime,
  formatDate,
  formatDuration,
  formatIsoDate,
  getPublishedPosts,
  parseDurationInput,
} from '../src/lib/format';

describe('formatDate', () => {
  it('formats a UTC date as D Mon YYYY', () => {
    expect(formatDate(new Date('2026-11-08T00:00:00.000Z'))).toBe('8 Nov 2026');
    expect(formatDate(new Date('2026-01-15T23:59:59.000Z'))).toBe('15 Jan 2026');
  });
});

describe('formatIsoDate', () => {
  it('formats YYYY-MM-DD strings accurately', () => {
    expect(formatIsoDate('2026-11-15')).toBe('15 Nov 2026');
    expect(formatIsoDate('2025-12-01')).toBe('1 Dec 2025');
  });

  it('returns the original string for malformed or out-of-range inputs', () => {
    expect(formatIsoDate('invalid-date')).toBe('invalid-date');
    expect(formatIsoDate('')).toBe('');
    expect(formatIsoDate('2026-00-01')).toBe('2026-00-01');
    expect(formatIsoDate('2026-13-01')).toBe('2026-13-01');
    expect(formatIsoDate('2026-01-00')).toBe('2026-01-00');
    expect(formatIsoDate('2026--01')).toBe('2026--01');
  });
});

describe('formatDuration', () => {
  it('formats seconds into m:ss', () => {
    expect(formatDuration(147)).toBe('2:27');
    expect(formatDuration(60)).toBe('1:00');
    expect(formatDuration(5)).toBe('0:05');
  });

  it('clamps negative or fractional values safely', () => {
    expect(formatDuration(-10)).toBe('0:00');
    expect(formatDuration(65.9)).toBe('1:05');
  });
});

describe('parseDurationInput', () => {
  it('parses m:ss and integer seconds accurately', () => {
    expect(parseDurationInput('2:27')).toBe(147);
    expect(parseDurationInput('0:05')).toBe(5);
    expect(parseDurationInput('147')).toBe(147);
    expect(parseDurationInput(194.8)).toBe(194);
  });

  it('rejects malformed or out-of-range durations', () => {
    expect(parseDurationInput('')).toBeNull();
    expect(parseDurationInput('2:65')).toBeNull();
    expect(parseDurationInput('-10')).toBeNull();
    expect(parseDurationInput(-1)).toBeNull();
    expect(parseDurationInput(90000)).toBeNull();
    expect(parseDurationInput('abc')).toBeNull();
  });
});

describe('estimateReadingTime', () => {
  it('returns minimum 1 minute for empty or short content', () => {
    expect(estimateReadingTime('')).toBe(1);
    expect(estimateReadingTime('Hello world')).toBe(1);
  });

  it('scales by ~200 words per minute and ignores code blocks', () => {
    const words = Array.from({ length: 450 }, (_, i) => `word${i}`).join(' ');
    expect(estimateReadingTime(words)).toBe(3);

    const codeOnly = '```ts\n' + words + '\n```\nShort text.';
    expect(estimateReadingTime(codeOnly)).toBe(1);

    const tildeCode = '~~~\n' + words + '\n~~~\nShort text.';
    expect(estimateReadingTime(tildeCode)).toBe(1);
  });

  it('honors positive finite frontmatter override and ignores invalid overrides', () => {
    expect(estimateReadingTime('short', 4)).toBe(4);
    expect(estimateReadingTime('short', Number.NaN)).toBe(1);
    expect(estimateReadingTime('short', Number.POSITIVE_INFINITY)).toBe(1);
  });
});

describe('getPublishedPosts', () => {
  it('filters drafts and sorts newest-first with deterministic tie-breaker', () => {
    const posts = [
      { id: 'older', data: { pubDate: new Date('2026-11-01'), draft: false } },
      { id: 'draft-post', data: { pubDate: new Date('2026-11-20'), draft: true } },
      { id: 'beta', data: { pubDate: new Date('2026-11-10'), draft: false } },
      { id: 'alpha', data: { pubDate: new Date('2026-11-10'), draft: false } },
    ];

    const result = getPublishedPosts(posts);
    expect(result.map((p) => p.id)).toEqual(['alpha', 'beta', 'older']);
    // Must not mutate original array
    expect(posts.map((p) => p.id)).toEqual(['older', 'draft-post', 'beta', 'alpha']);
  });
});
