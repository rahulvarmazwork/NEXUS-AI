import crypto from 'node:crypto';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;

interface PendingStateEntry {
  nonceHash: string;
  mode: 'login' | 'link';
  linkUserId?: string;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __nexusOauthPendingStates?: Map<string, PendingStateEntry>;
};

const pendingStates = (globalStore.__nexusOauthPendingStates ??= new Map());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'nexus_session';

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  try {
    return new URL(getAppUrl()).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

export function getGoogleRedirectUri(): string {
  return `${getAppUrl()}/auth/callback`;
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env['GOOGLE_CLIENT_ID']?.trim() && process.env['GOOGLE_CLIENT_SECRET']?.trim());
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(mode: 'login' | 'link' = 'login', linkUserId?: string): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    mode,
    linkUserId,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): PendingStateEntry | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  const ok =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);
  return ok ? entry : null;
}

export function isAllowedRequestOrigin(reqOrigin: string | undefined, hostHeader: string | undefined, forwardedHost: string | undefined, xRequestedWith: string | undefined): boolean {
  // Custom same-origin header allowed for JS clients
  if (xRequestedWith === 'NEXUS-AI' && !reqOrigin) return true;
  if (!reqOrigin) return false;
  if (reqOrigin === getExpectedOrigin()) return true;
  // Local dev fallback when testing on localhost/127.0.0.1
  try {
    const originHost = new URL(reqOrigin).host;
    const expectedHost = forwardedHost?.split(',')[0]?.trim() || hostHeader?.trim() || '';
    if (originHost && expectedHost && originHost === expectedHost) return true;
  } catch {
    return false;
  }
  return false;
}

export function renderOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Google authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Google authentication successful. This window will close automatically.'
    : 'Google authentication failed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>NEXUS AI — OAuth Callback</title></head>
  <body style="font-family:system-ui,sans-serif;background:#0D1829;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center;">
    <div>
      <p style="font-size:14px;color:#cbd5e1;">${statusText}</p>
    </div>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/#/account';
        }
      })();
    </script>
  </body>
</html>`;
}
