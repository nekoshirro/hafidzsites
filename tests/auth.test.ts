import { describe, expect, it } from 'vitest';
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  checkLoginRateLimit,
  clearLoginFailures,
  createSessionToken,
  getClientIp,
  getSessionCookie,
  isAuthConfigured,
  isHttpsRequest,
  isSameOriginRequest,
  recordLoginFailure,
  resetLoginRateLimitStore,
  sanitizeNextPath,
  SESSION_COOKIE_NAME,
  verifyCredentials,
  verifySessionToken,
} from '../src/lib/auth';

const TEST_ENV = {
  ADMIN_USERNAME: 'admin',
  ADMIN_PASSWORD: 'super-secret-password',
  SESSION_SECRET: '0123456789abcdef0123456789abcdef',
};

describe('auth configuration & credentials', () => {
  it('detects missing or weak secrets cleanly', () => {
    expect(isAuthConfigured({})).toBe(false);
    expect(isAuthConfigured({ ADMIN_PASSWORD: 'pw', SESSION_SECRET: 'short' })).toBe(false);
    expect(isAuthConfigured(TEST_ENV)).toBe(true);
  });

  it('verifies valid and invalid credentials without leaking', async () => {
    expect(await verifyCredentials('admin', 'super-secret-password', {})).toEqual({
      ok: false,
      configured: false,
      username: '',
    });

    expect(await verifyCredentials('admin', 'super-secret-password', TEST_ENV)).toEqual({
      ok: true,
      configured: true,
      username: 'admin',
    });

    expect(await verifyCredentials('admin', 'wrong-password', TEST_ENV)).toEqual({
      ok: false,
      configured: true,
      username: 'admin',
    });

    expect(await verifyCredentials('other', 'super-secret-password', TEST_ENV)).toEqual({
      ok: false,
      configured: true,
      username: 'admin',
    });

    expect(await verifyCredentials(undefined, 'super-secret-password', TEST_ENV)).toEqual({
      ok: false,
      configured: true,
      username: 'admin',
    });

    expect(await verifyCredentials('', 'super-secret-password', TEST_ENV)).toEqual({
      ok: false,
      configured: true,
      username: 'admin',
    });
  });
});

describe('HMAC session tokens', () => {
  it('signs and verifies valid session tokens', async () => {
    const token = await createSessionToken('admin', TEST_ENV.SESSION_SECRET, 3600, 1000);
    const payload = await verifySessionToken(token, TEST_ENV.SESSION_SECRET, 1500);
    expect(payload).toEqual({ sub: 'admin', iat: 1000, exp: 4600 });
  });

  it('rejects expired, tampered, or malformed tokens', async () => {
    const token = await createSessionToken('admin', TEST_ENV.SESSION_SECRET, 60, 1000);
    expect(await verifySessionToken(token, TEST_ENV.SESSION_SECRET, 1060)).toBeNull();
    expect(await verifySessionToken(`${token}x`, TEST_ENV.SESSION_SECRET, 1010)).toBeNull();
    expect(await verifySessionToken('invalid.token', TEST_ENV.SESSION_SECRET, 1010)).toBeNull();
    expect(await verifySessionToken(undefined, TEST_ENV.SESSION_SECRET, 1010)).toBeNull();
    expect(await verifySessionToken(token, 'short', 1010)).toBeNull();
  });
});

describe('cookies, CSRF origin checks, and redirects', () => {
  it('parses and builds session cookies with HttpOnly & SameSite', () => {
    const httpsCookie = buildSessionCookieHeader('abc.def', { isHttps: true, maxAge: 120 });
    expect(httpsCookie).toContain(`${SESSION_COOKIE_NAME}=abc.def`);
    expect(httpsCookie).toContain('HttpOnly');
    expect(httpsCookie).toContain('SameSite=Lax');
    expect(httpsCookie).toContain('Secure');

    const httpCookie = buildSessionCookieHeader('abc.def', { isHttps: false });
    expect(httpCookie).not.toContain('Secure');

    const cleared = buildClearSessionCookieHeader(true);
    expect(cleared).toContain('Max-Age=0');
    expect(cleared).toContain('Secure');

    expect(getSessionCookie(`foo=bar; ${SESSION_COOKIE_NAME}=tok%2E123; baz=1`)).toBe('tok.123');
    expect(getSessionCookie(`${SESSION_COOKIE_NAME}=%E0%A4%A`)).toBeUndefined();
    expect(getSessionCookie(`${SESSION_COOKIE_NAME}=%ZZ`)).toBeUndefined();
    expect(getSessionCookie(null)).toBeUndefined();
  });

  it('blocks cross-site Origin, Referer, or Sec-Fetch-Site headers', () => {
    const sameOriginReq = new Request('https://example.com/api/posts', {
      method: 'POST',
      headers: { Origin: 'https://example.com', 'Sec-Fetch-Site': 'same-origin' },
    });
    expect(isSameOriginRequest(sameOriginReq)).toBe(true);

    const crossOriginReq = new Request('https://example.com/api/posts', {
      method: 'POST',
      headers: { Origin: 'https://evil.example' },
    });
    expect(isSameOriginRequest(crossOriginReq)).toBe(false);

    const crossRefererReq = new Request('https://example.com/api/posts', {
      method: 'POST',
      headers: { Referer: 'https://evil.example/form.html' },
    });
    expect(isSameOriginRequest(crossRefererReq)).toBe(false);

    const crossSiteFetch = new Request('https://example.com/api/posts', {
      method: 'POST',
      headers: { 'Sec-Fetch-Site': 'cross-site' },
    });
    expect(isSameOriginRequest(crossSiteFetch)).toBe(false);

    const tlsProxyReq = new Request('http://example.com/api/posts', {
      method: 'POST',
      headers: { 'X-Forwarded-Proto': 'https', Origin: 'https://example.com' },
    });
    expect(isSameOriginRequest(tlsProxyReq)).toBe(true);

    const tlsProxyCrossOrigin = new Request('http://example.com/api/posts', {
      method: 'POST',
      headers: { 'X-Forwarded-Proto': 'https', Origin: 'https://evil.example' },
    });
    expect(isSameOriginRequest(tlsProxyCrossOrigin)).toBe(false);
  });

  it('prevents open redirects and control chars in sanitizeNextPath and detects HTTPS behind proxies', () => {
    expect(sanitizeNextPath('/studio/hello?tab=posts')).toBe('/studio/hello?tab=posts');
    expect(sanitizeNextPath('//evil.com')).toBe('/studio');
    expect(sanitizeNextPath('https://evil.com')).toBe('/studio');
    expect(sanitizeNextPath('/\\evil.com')).toBe('/studio');
    expect(sanitizeNextPath('/studio\nSet-Cookie: a=b')).toBe('/studio');
    expect(sanitizeNextPath(null)).toBe('/studio');

    const proxiedReq = new Request('http://internal/api/login', {
      headers: { 'X-Forwarded-Proto': 'https, http' },
    });
    expect(isHttpsRequest(proxiedReq, new URL(proxiedReq.url))).toBe(true);
    const plainReq = new Request('http://localhost:4321/api/login');
    expect(isHttpsRequest(plainReq, new URL(plainReq.url))).toBe(false);
  });

  it('enforces sliding-window login rate limiting per client IP', () => {
    resetLoginRateLimitStore();
    const ip = '203.0.113.42';
    const baseTime = 1_000_000;

    for (let i = 0; i < 9; i++) {
      recordLoginFailure(ip, baseTime + i * 1000);
      expect(checkLoginRateLimit(ip, baseTime + i * 1000).allowed).toBe(true);
    }

    recordLoginFailure(ip, baseTime + 9000);
    const blocked = checkLoginRateLimit(ip, baseTime + 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Clears cleanly on successful auth or after window expiry
    expect(checkLoginRateLimit(ip, baseTime + 5 * 60 * 1000 + 10_000).allowed).toBe(true);
    recordLoginFailure(ip, baseTime + 600_000);
    clearLoginFailures(ip);
    expect(checkLoginRateLimit(ip, baseTime + 600_001).allowed).toBe(true);

    const ipReq = new Request('https://example.com/login', {
      headers: { 'CF-Connecting-IP': '198.51.100.7' },
    });
    expect(getClientIp(ipReq)).toBe('198.51.100.7');

    const vercelAntiSpoofReq = new Request('https://example.com/login', {
      headers: {
        'CF-Connecting-IP': '1.2.3.4',
        'X-Vercel-Forwarded-For': '203.0.113.9, 10.0.0.1',
      },
    });
    expect(getClientIp(vercelAntiSpoofReq)).toBe('203.0.113.9');

    const cloudflareReq = new Request('https://example.com/login', {
      headers: {
        'CF-Ray': 'abc123',
        'CF-Connecting-IP': '198.51.100.8',
        'X-Vercel-Forwarded-For': '203.0.113.9',
      },
    });
    expect(getClientIp(cloudflareReq)).toBe('198.51.100.8');
  });
});
