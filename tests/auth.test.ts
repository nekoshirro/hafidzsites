import { describe, expect, it } from 'vitest';
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  createSessionToken,
  getSessionCookie,
  isAuthConfigured,
  isSameOriginRequest,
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
    expect(getSessionCookie(null)).toBeUndefined();
  });

  it('blocks cross-site Origin or Sec-Fetch-Site headers', () => {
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

    const crossSiteFetch = new Request('https://example.com/api/posts', {
      method: 'POST',
      headers: { 'Sec-Fetch-Site': 'cross-site' },
    });
    expect(isSameOriginRequest(crossSiteFetch)).toBe(false);
  });

  it('prevents open redirects in sanitizeNextPath', () => {
    expect(sanitizeNextPath('/studio/hello')).toBe('/studio/hello');
    expect(sanitizeNextPath('//evil.com')).toBe('/studio');
    expect(sanitizeNextPath('https://evil.com')).toBe('/studio');
    expect(sanitizeNextPath('/\\evil.com')).toBe('/studio');
    expect(sanitizeNextPath(null)).toBe('/studio');
  });
});
