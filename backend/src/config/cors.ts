import type { Request } from 'express';

export function getAllowedCorsOrigins(): string[] {
  const raw = process.env['CORS_ORIGIN'] || process.env['FRONTEND_URL'] || '';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\//i.test(s))
    .map((s) => {
      try {
        return new URL(s).origin;
      } catch {
        return '';
      }
    })
    .filter(Boolean);
}

export function getAppUrl(req?: Request): string {
  const raw = (process.env['APP_URL'] || '').trim();
  if (/^https?:\/\//i.test(raw) && !raw.includes('MY_APP_URL')) {
    return raw.replace(/\/+$/, '');
  }
  if (req) {
    const protoHeader = req.headers['x-forwarded-proto'];
    const proto = typeof protoHeader === 'string' && protoHeader.trim()
      ? protoHeader.split(',')[0].trim()
      : req.protocol || 'http';
    const hostHeader = req.headers['x-forwarded-host'] || req.headers['host'];
    const host = typeof hostHeader === 'string' && hostHeader.trim()
      ? hostHeader.split(',')[0].trim()
      : 'localhost:3000';
    return `${proto}://${host}`.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

export function getExpectedOrigin(req?: Request): string {
  try {
    return new URL(getAppUrl(req)).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

export function getGoogleRedirectUri(req?: Request): string {
  return `${getAppUrl(req)}/auth/callback`;
}

export function isAllowedRequestOrigin(
  reqOrigin: string | undefined,
  hostHeader: string | undefined,
  forwardedHost: string | undefined,
  xRequestedWith: string | undefined
): boolean {
  if (xRequestedWith === 'NEXUS-AI' && !reqOrigin) return true;
  if (!reqOrigin) return false;
  if (reqOrigin === getExpectedOrigin()) return true;
  if (getAllowedCorsOrigins().includes(reqOrigin)) return true;
  try {
    const originHost = new URL(reqOrigin).host;
    const expectedHost = forwardedHost?.split(',')[0]?.trim() || hostHeader?.trim() || '';
    if (originHost && expectedHost && originHost === expectedHost) return true;
  } catch {
    return false;
  }
  return false;
}
