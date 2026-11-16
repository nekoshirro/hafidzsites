import { formatIsoDate } from './format';

export type ContributionLevel = 0 | 1 | 2 | 3 | 4;

export interface ContributionDay {
  date: string;
  count: number;
  level: ContributionLevel;
}

export interface ContributionCell {
  x: number;
  y: number;
  date: string;
  count: number;
  level: ContributionLevel;
  title: string;
}

export interface MonthLabel {
  x: number;
  label: string;
}

export interface ContributionGraphData {
  username: string;
  profileUrl: string;
  total: number;
  isFallback: boolean;
  months: MonthLabel[];
  cells: ContributionCell[];
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const COL_STEP = 12;
const ROW_STEP = 12;
const TOP_OFFSET = 16;
const TOTAL_WEEKS = 53;

function toIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function clampLevel(level: number): ContributionLevel {
  if (level <= 0) return 0;
  if (level === 1) return 1;
  if (level === 2) return 2;
  if (level === 3) return 3;
  return 4;
}

/**
 * Generates a deterministic 365-day sample contribution series ending at `referenceDate`.
 */
export function generateSampleContributions(
  referenceDate: Date = new Date(),
): ContributionDay[] {
  const end = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate(),
    ),
  );
  const start = new Date(end);
  start.setUTCDate(end.getUTCDate() - 364);

  const days: ContributionDay[] = [];
  for (let i = 0; i < 365; i++) {
    const current = new Date(start);
    current.setUTCDate(start.getUTCDate() + i);
    const seed = (i * 37 + current.getUTCMonth() * 13 + current.getUTCDay() * 7) % 23;
    let count = 0;
    let level: ContributionLevel = 0;

    if (seed === 1 || seed === 5 || seed === 11) {
      count = 2;
      level = 1;
    } else if (seed === 7 || seed === 17) {
      count = 6;
      level = 2;
    } else if (seed === 13) {
      count = 12;
      level = 3;
    } else if (seed === 19) {
      count = 21;
      level = 4;
    }

    days.push({
      date: toIsoDate(current),
      count,
      level,
    });
  }
  return days;
}

/**
 * Builds the 53x7 SVG layout cells and month header positions from daily contributions.
 */
export function buildContributionGrid(
  days: readonly ContributionDay[],
  options: { username: string; total?: number; isFallback: boolean },
): ContributionGraphData {
  const safeUsername = options.username.trim();
  const profileUrl = safeUsername
    ? `https://github.com/${encodeURIComponent(safeUsername)}`
    : 'https://github.com';

  const validDays = days.filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day.date));
  if (validDays.length === 0) {
    return {
      username: safeUsername,
      profileUrl,
      total: 0,
      isFallback: options.isFallback,
      months: [],
      cells: [],
    };
  }

  const sorted = validDays.slice().sort((a, b) => a.date.localeCompare(b.date));
  const byDate = new Map<string, ContributionDay>();
  for (const day of sorted) {
    byDate.set(day.date, day);
  }

  const lastDateStr = sorted[sorted.length - 1].date;
  const [endY, endM, endD] = lastDateStr.split('-').map(Number);
  const endDate = new Date(Date.UTC(endY, endM - 1, endD));
  if (Number.isNaN(endDate.getTime())) {
    return {
      username: safeUsername,
      profileUrl,
      total: 0,
      isFallback: options.isFallback,
      months: [],
      cells: [],
    };
  }

  // Align column 0 to the Sunday 52 weeks before the week containing endDate.
  const endSunday = new Date(endDate);
  endSunday.setUTCDate(endDate.getUTCDate() - endDate.getUTCDay());
  const gridStart = new Date(endSunday);
  gridStart.setUTCDate(endSunday.getUTCDate() - (TOTAL_WEEKS - 1) * 7);

  const cells: ContributionCell[] = [];
  const months: MonthLabel[] = [];
  let lastMonth = -1;
  let lastMonthCol = -3;
  let computedTotal = 0;

  for (let col = 0; col < TOTAL_WEEKS; col++) {
    for (let row = 0; row < 7; row++) {
      const current = new Date(gridStart);
      current.setUTCDate(gridStart.getUTCDate() + col * 7 + row);
      if (current.getTime() > endDate.getTime()) {
        continue;
      }

      const iso = toIsoDate(current);
      const entry = byDate.get(iso);
      const count = entry ? Math.max(0, entry.count) : 0;
      const level = entry ? clampLevel(entry.level) : 0;
      computedTotal += count;

      if (row === 0) {
        const monthIdx = current.getUTCMonth();
        if (monthIdx !== lastMonth && col - lastMonthCol >= 2) {
          months.push({
            x: col * COL_STEP,
            label: MONTH_NAMES[monthIdx] ?? '',
          });
          lastMonth = monthIdx;
          lastMonthCol = col;
        }
      }

      const plural = count === 1 ? 'contribution' : 'contributions';
      cells.push({
        x: col * COL_STEP,
        y: TOP_OFFSET + row * ROW_STEP,
        date: iso,
        count,
        level,
        title: `${count} ${plural} on ${formatIsoDate(iso)}`,
      });
    }
  }

  return {
    username: safeUsername,
    profileUrl,
    total: typeof options.total === 'number' ? options.total : computedTotal,
    isFallback: options.isFallback,
    months,
    cells,
  };
}

interface JogruberResponse {
  total?: Record<string, number>;
  contributions?: Array<{
    date: string;
    count: number;
    level: number;
  }>;
}

export interface ContributionFetchOptions {
  cacheTtlMs?: number;
  staleTtlMs?: number;
}

interface ContributionCacheEntry {
  data: ContributionGraphData;
  fetchedAt: number;
  expiresAt?: number;
}

const GITHUB_USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
const MAX_CACHE_ENTRIES = 64;
const FALLBACK_CACHE_TTL_MS = 60_000;
const contributionCache = new Map<string, ContributionCacheEntry>();
const inFlightFetches = new Map<string, Promise<ContributionGraphData>>();

function setCacheEntry(key: string, data: ContributionGraphData, expiresAt?: number): void {
  if (contributionCache.size >= MAX_CACHE_ENTRIES && !contributionCache.has(key)) {
    const firstKey = contributionCache.keys().next().value;
    if (firstKey !== undefined) {
      contributionCache.delete(firstKey);
    }
  }
  contributionCache.set(key, { data, fetchedAt: Date.now(), expiresAt });
}

async function fetchLiveContributionGraph(username: string): Promise<ContributionGraphData> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);

  try {
    const res = await fetch(
      `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      },
    );

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const payload = (await res.json()) as JogruberResponse;
    if (!Array.isArray(payload.contributions) || payload.contributions.length === 0) {
      throw new Error('Empty contribution payload');
    }

    const days: ContributionDay[] = payload.contributions.map((item) => ({
      date: String(item.date),
      count: Number(item.count) || 0,
      level: clampLevel(Number(item.level) || 0),
    }));

    const total =
      typeof payload.total?.lastYear === 'number' ? payload.total.lastYear : undefined;

    return buildContributionGrid(days, {
      username,
      total,
      isFallback: false,
    });
  } catch {
    return buildContributionGrid(generateSampleContributions(), {
      username,
      isFallback: true,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetches GitHub contributions for `username` with strict timeout, optional SWR cache, and clean fallback.
 */
export async function getContributionGraph(
  username: string,
  options: ContributionFetchOptions = {},
): Promise<ContributionGraphData> {
  const trimmed = username.trim();
  if (!trimmed || !GITHUB_USERNAME_RE.test(trimmed)) {
    return buildContributionGrid(generateSampleContributions(), {
      username: '',
      isFallback: true,
    });
  }

  const cacheTtlMs = options.cacheTtlMs ?? 0;
  const staleTtlMs = options.staleTtlMs ?? cacheTtlMs * 4;
  const cacheKey = trimmed.toLowerCase();
  const cached = cacheTtlMs > 0 ? contributionCache.get(cacheKey) : undefined;

  if (cacheTtlMs > 0 && cached) {
    const now = Date.now();
    if (cached.data.isFallback) {
      if (cached.expiresAt && now < cached.expiresAt) {
        return cached.data;
      }
    } else {
      const age = now - cached.fetchedAt;
      if (age < cacheTtlMs) {
        return cached.data;
      }
      if (age < staleTtlMs) {
        if (!inFlightFetches.has(cacheKey)) {
          const refresh = fetchLiveContributionGraph(trimmed)
            .then((fresh) => {
              if (!fresh.isFallback) {
                setCacheEntry(cacheKey, fresh);
              }
              return fresh;
            })
            .finally(() => {
              inFlightFetches.delete(cacheKey);
            });
          inFlightFetches.set(cacheKey, refresh);
        }
        return cached.data;
      }
    }
  }

  const existingFlight = cacheTtlMs > 0 ? inFlightFetches.get(cacheKey) : undefined;
  if (existingFlight) {
    return existingFlight;
  }

  const pending = fetchLiveContributionGraph(trimmed)
    .then((result) => {
      if (cacheTtlMs > 0) {
        if (!result.isFallback) {
          setCacheEntry(cacheKey, result);
          return result;
        }
        if (cached && !cached.data.isFallback) {
          return cached.data;
        }
        setCacheEntry(cacheKey, result, Date.now() + Math.min(cacheTtlMs, FALLBACK_CACHE_TTL_MS));
      }
      return result;
    })
    .finally(() => {
      if (cacheTtlMs > 0) {
        inFlightFetches.delete(cacheKey);
      }
    });

  if (cacheTtlMs > 0) {
    inFlightFetches.set(cacheKey, pending);
  }

  return pending;
}
