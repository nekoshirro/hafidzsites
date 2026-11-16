import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildContributionGrid,
  generateSampleContributions,
  getContributionGraph,
} from '../src/lib/github';

describe('generateSampleContributions', () => {
  it('produces 365 sequential UTC days ending on the reference date', () => {
    const ref = new Date('2026-11-15T12:00:00Z');
    const days = generateSampleContributions(ref);

    expect(days).toHaveLength(365);
    expect(days[0].date).toBe('2025-11-16');
    expect(days[days.length - 1].date).toBe('2026-11-15');
  });
});

describe('buildContributionGrid', () => {
  it('handles empty or malformed contribution arrays gracefully', () => {
    const grid = buildContributionGrid([], { username: 'octocat', isFallback: true });
    expect(grid.cells).toEqual([]);
    expect(grid.months).toEqual([]);
    expect(grid.total).toBe(0);
    expect(grid.profileUrl).toBe('https://github.com/octocat');

    const malformed = buildContributionGrid(
      [{ date: 'not-a-date', count: 5, level: 2 }],
      { username: 'octocat', isFallback: true },
    );
    expect(malformed.cells).toEqual([]);
    expect(malformed.total).toBe(0);
  });

  it('builds a 53-week grid within the 634x98 viewBox bounds', () => {
    const days = generateSampleContributions(new Date('2026-11-15T00:00:00Z'));
    const grid = buildContributionGrid(days, { username: 'alice', isFallback: false });

    expect(grid.cells.length).toBeGreaterThanOrEqual(365);
    expect(grid.cells.length).toBeLessThanOrEqual(53 * 7);
    expect(grid.months.length).toBeGreaterThanOrEqual(11);

    for (const cell of grid.cells) {
      expect(cell.x).toBeGreaterThanOrEqual(0);
      expect(cell.x).toBeLessThanOrEqual(624);
      expect(cell.y).toBeGreaterThanOrEqual(16);
      expect(cell.y).toBeLessThanOrEqual(88);
      expect(cell.level).toBeGreaterThanOrEqual(0);
      expect(cell.level).toBeLessThanOrEqual(4);
    }

    const lastCell = grid.cells[grid.cells.length - 1];
    expect(lastCell.date).toBe('2026-11-15');
  });

  it('formats singular vs plural contribution titles accurately', () => {
    const grid = buildContributionGrid(
      [
        { date: '2026-11-14', count: 1, level: 1 },
        { date: '2026-11-15', count: 3, level: 2 },
      ],
      { username: '', isFallback: true },
    );

    const day14 = grid.cells.find((c) => c.date === '2026-11-14');
    const day15 = grid.cells.find((c) => c.date === '2026-11-15');
    expect(day14?.title).toBe('1 contribution on 14 Nov 2026');
    expect(day15?.title).toBe('3 contributions on 15 Nov 2026');
    expect(grid.profileUrl).toBe('https://github.com');
  });
});

describe('getContributionGraph', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns fallback grid immediately when username is blank or invalid', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const result = await getContributionGraph('   ');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result.isFallback).toBe(true);
    expect(result.cells.length).toBeGreaterThan(0);

    const invalid = await getContributionGraph('-bad/username?');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(invalid.isFallback).toBe(true);
  });

  it('caches live responses when cacheTtlMs is enabled', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          total: { lastYear: 77 },
          contributions: [{ date: '2026-11-15', count: 5, level: 2 }],
        }),
        { status: 200 },
      ),
    );

    const first = await getContributionGraph('cached-user-1', { cacheTtlMs: 60_000 });
    const second = await getContributionGraph('cached-user-1', { cacheTtlMs: 60_000 });
    expect(first.total).toBe(77);
    expect(second.total).toBe(77);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const failSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Upstream down'));
    const errFirst = await getContributionGraph('failing-user-1', { cacheTtlMs: 60_000 });
    const errSecond = await getContributionGraph('failing-user-1', { cacheTtlMs: 60_000 });
    expect(errFirst.isFallback).toBe(true);
    expect(errSecond.isFallback).toBe(true);
    expect(failSpy).toHaveBeenCalledTimes(1);
  });

  it('parses valid API responses and falls back cleanly on network errors', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          total: { lastYear: 42 },
          contributions: [
            { date: '2026-11-14', count: 10, level: 2 },
            { date: '2026-11-15', count: 32, level: 4 },
          ],
        }),
        { status: 200 },
      ),
    );

    const live = await getContributionGraph('octocat');
    expect(live.isFallback).toBe(false);
    expect(live.total).toBe(42);
    expect(live.profileUrl).toBe('https://github.com/octocat');

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network down'));
    const fallback = await getContributionGraph('octocat');
    expect(fallback.isFallback).toBe(true);
    expect(fallback.username).toBe('octocat');
    expect(fallback.cells.length).toBeGreaterThan(0);
  });
});
