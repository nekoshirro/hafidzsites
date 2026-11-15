const MONTH_SHORT = [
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

/**
 * Formats a Date as "8 Nov 2026" using UTC components to avoid timezone drift.
 */
export function formatDate(date: Date): string {
  const day = date.getUTCDate();
  const month = MONTH_SHORT[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

/**
 * Formats an ISO YYYY-MM-DD string as "8 Nov 2026".
 */
export function formatIsoDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    return isoDate;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return isoDate;
  }
  const monthLabel = MONTH_SHORT[month - 1];
  return `${day} ${monthLabel} ${year}`;
}

/**
 * Formats duration in seconds as "m:ss" (e.g., 147 -> "2:27").
 */
export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * Parses either numeric seconds ("147") or "m:ss" ("2:27") into integer seconds.
 */
export function parseDurationInput(raw: string | number): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 && raw <= 86400 ? Math.floor(raw) : null;
  }
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    const secs = Number(trimmed);
    return secs >= 0 && secs <= 86400 ? secs : null;
  }
  const match = /^(\d+):([0-5]\d)$/.exec(trimmed);
  if (!match) return null;
  const mins = Number(match[1]);
  const secs = Number(match[2]);
  const total = mins * 60 + secs;
  return total <= 86400 ? total : null;
}

/**
 * Computes estimated reading time in minutes (minimum 1 minute).
 */
export function estimateReadingTime(markdownBody: string, overrideMinutes?: number): number {
  if (
    typeof overrideMinutes === 'number' &&
    Number.isFinite(overrideMinutes) &&
    overrideMinutes > 0
  ) {
    return Math.round(overrideMinutes);
  }
  const plainText = markdownBody
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/~~~[\s\S]*?~~~/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/[#>*_\-[\]()!]/g, ' ')
    .trim();

  if (!plainText) {
    return 1;
  }
  const words = plainText.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export interface SortablePost {
  id: string;
  data: {
    pubDate: Date;
    draft?: boolean;
  };
}

/**
 * Filters out drafts and sorts posts newest-first by pubDate, then id.
 */
export function getPublishedPosts<T extends SortablePost>(posts: readonly T[]): T[] {
  return posts
    .filter((post) => !post.data.draft)
    .slice()
    .sort((a, b) => {
      const timeDiff = b.data.pubDate.getTime() - a.data.pubDate.getTime();
      if (timeDiff !== 0) {
        return timeDiff;
      }
      return a.id.localeCompare(b.id);
    });
}
