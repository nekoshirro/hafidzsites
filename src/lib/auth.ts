import { hasControlChar } from './validation';

export const SESSION_COOKIE_NAME = 'portfolio_session';
const DEFAULT_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AuthEnv {
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
}

export interface SessionPayload {
  sub: string;
  iat: number;
  exp: number;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): Uint8Array | null {
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (encoded.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function sha256(input: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return new Uint8Array(digest);
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const secretBytes = new TextEncoder().encode(secret);
  return crypto.subtle.importKey(
    'raw',
    secretBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export function isAuthConfigured(env: AuthEnv): boolean {
  return Boolean(
    env.ADMIN_PASSWORD &&
      env.ADMIN_PASSWORD.trim().length > 0 &&
      env.SESSION_SECRET &&
      env.SESSION_SECRET.trim().length >= 16,
  );
}

export async function verifyCredentials(
  username: string | undefined,
  password: string,
  env: AuthEnv,
): Promise<{ ok: boolean; configured: boolean; username: string }> {
  if (!isAuthConfigured(env)) {
    return { ok: false, configured: false, username: '' };
  }
  const expectedUser = (env.ADMIN_USERNAME ?? 'admin').trim() || 'admin';
  const expectedPass = env.ADMIN_PASSWORD as string;

  const trimmedUser = (username ?? '').trim();
  const actualUserHash = await sha256(trimmedUser);
  const expectedUserHash = await sha256(expectedUser);
  const userMatches = trimmedUser.length > 0 && constantTimeEqual(actualUserHash, expectedUserHash);

  const actualPassHash = await sha256(password);
  const expectedPassHash = await sha256(expectedPass);
  const passMatches = constantTimeEqual(actualPassHash, expectedPassHash);

  return {
    ok: userMatches && passMatches,
    configured: true,
    username: expectedUser,
  };
}

export async function createSessionToken(
  username: string,
  secret: string,
  ttlSeconds: number = DEFAULT_SESSION_TTL_SECONDS,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<string> {
  const payload: SessionPayload = {
    sub: username,
    iat: nowSeconds,
    exp: nowSeconds + ttlSeconds,
  };
  const payloadJson = JSON.stringify(payload);
  const payloadB64 = toBase64Url(new TextEncoder().encode(payloadJson));

  const key = await importHmacKey(secret);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(signature));
  return `${payloadB64}.${sigB64}`;
}

export async function verifySessionToken(
  token: string | undefined,
  secret: string | undefined,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<SessionPayload | null> {
  if (!token || !secret || secret.trim().length < 16) {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) {
    return null;
  }

  const sigBytes = fromBase64Url(sigB64);
  if (!sigBytes) {
    return null;
  }

  const key = await importHmacKey(secret);
  const expectedSig = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64)),
  );
  if (!constantTimeEqual(sigBytes, expectedSig)) {
    return null;
  }

  const payloadBytes = fromBase64Url(payloadB64);
  if (!payloadBytes) {
    return null;
  }

  try {
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as Partial<SessionPayload>;
    if (
      typeof parsed.sub !== 'string' ||
      parsed.sub.trim().length === 0 ||
      typeof parsed.iat !== 'number' ||
      !Number.isFinite(parsed.iat) ||
      typeof parsed.exp !== 'number' ||
      !Number.isFinite(parsed.exp) ||
      parsed.iat > parsed.exp
    ) {
      return null;
    }
    if (parsed.exp <= nowSeconds) {
      return null;
    }
    return {
      sub: parsed.sub,
      iat: parsed.iat,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function getSessionCookie(cookieHeader: string | null): string | undefined {
  if (!cookieHeader) return undefined;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex === -1) continue;
    const name = pair.slice(0, eqIndex).trim();
    if (name === SESSION_COOKIE_NAME) {
      const rawValue = pair.slice(eqIndex + 1).trim();
      if (!rawValue) return undefined;
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

export function buildSessionCookieHeader(
  token: string,
  options: { isHttps: boolean; maxAge?: number },
): string {
  const maxAge = options.maxAge ?? DEFAULT_SESSION_TTL_SECONDS;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (options.isHttps) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearSessionCookieHeader(isHttps: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

/**
 * Basic CSRF check for mutating requests:
 * rejects explicit cross-site Sec-Fetch-Site, Origin, or Referer headers.
 */
export function isSameOriginRequest(request: Request): boolean {
  const secFetchSite = request.headers.get('sec-fetch-site');
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return false;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(request.url);
  } catch {
    return false;
  }

  const allowedOrigins = new Set<string>([parsedUrl.origin]);
  if (parsedUrl.protocol === 'http:' && isHttpsRequest(request, parsedUrl)) {
    allowedOrigins.add(`https://${parsedUrl.host}`);
  }

  const origin = request.headers.get('origin');
  if (origin) {
    try {
      return allowedOrigins.has(new URL(origin).origin);
    } catch {
      return false;
    }
  }

  const referer = request.headers.get('referer');
  if (referer) {
    try {
      return allowedOrigins.has(new URL(referer).origin);
    } catch {
      return false;
    }
  }

  return true;
}

export function isHttpsRequest(request: Request, url: URL): boolean {
  if (url.protocol === 'https:') return true;
  const forwardedProto = request.headers.get('x-forwarded-proto');
  if (!forwardedProto) return false;
  const firstProto = forwardedProto.split(',')[0]?.trim().toLowerCase();
  return firstProto === 'https';
}

export function sanitizeNextPath(rawNext: string | null | undefined, fallback = '/studio'): string {
  if (!rawNext) return fallback;
  const trimmed = rawNext.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.includes('\\') ||
    hasControlChar(trimmed)
  ) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed, 'https://example.invalid');
    if (parsed.origin !== 'https://example.invalid') {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

const LOGIN_RATE_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_RATE_MAX_FAILURES = 10;
const LOGIN_RATE_MAX_BUCKETS = 2048;

interface RateBucket {
  failures: number[];
}

const loginRateBuckets = new Map<string, RateBucket>();

export function getClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp && request.headers.has('cf-ray')) {
    return cfIp.slice(0, 64);
  }
  const vercelForwarded = request.headers.get('x-vercel-forwarded-for');
  if (vercelForwarded) {
    const first = vercelForwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);
  if (cfIp) return cfIp.slice(0, 64);
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  return 'unknown';
}

function pruneFailures(failures: number[], nowMs: number): number[] {
  const cutoff = nowMs - LOGIN_RATE_WINDOW_MS;
  return failures.filter((ts) => ts > cutoff);
}

export function checkLoginRateLimit(
  clientKey: string,
  nowMs: number = Date.now(),
): { allowed: boolean; retryAfterSeconds: number } {
  const bucket = loginRateBuckets.get(clientKey);
  if (!bucket) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  const recent = pruneFailures(bucket.failures, nowMs);
  if (recent.length === 0) {
    loginRateBuckets.delete(clientKey);
    return { allowed: true, retryAfterSeconds: 0 };
  }
  loginRateBuckets.set(clientKey, { failures: recent });
  if (recent.length >= LOGIN_RATE_MAX_FAILURES) {
    const oldest = recent[0];
    const retryAfterMs = Math.max(1000, oldest + LOGIN_RATE_WINDOW_MS - nowMs);
    return { allowed: false, retryAfterSeconds: Math.ceil(retryAfterMs / 1000) };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordLoginFailure(clientKey: string, nowMs: number = Date.now()): void {
  if (loginRateBuckets.size >= LOGIN_RATE_MAX_BUCKETS && !loginRateBuckets.has(clientKey)) {
    for (const [key, bucket] of loginRateBuckets.entries()) {
      if (pruneFailures(bucket.failures, nowMs).length === 0) {
        loginRateBuckets.delete(key);
      }
    }
    if (loginRateBuckets.size >= LOGIN_RATE_MAX_BUCKETS) {
      const firstKey = loginRateBuckets.keys().next().value;
      if (firstKey !== undefined) {
        loginRateBuckets.delete(firstKey);
      }
    }
  }
  const existing = loginRateBuckets.get(clientKey);
  const recent = existing ? pruneFailures(existing.failures, nowMs) : [];
  loginRateBuckets.set(clientKey, { failures: [...recent, nowMs] });
}

export function clearLoginFailures(clientKey: string): void {
  loginRateBuckets.delete(clientKey);
}

export function resetLoginRateLimitStore(): void {
  loginRateBuckets.clear();
}
