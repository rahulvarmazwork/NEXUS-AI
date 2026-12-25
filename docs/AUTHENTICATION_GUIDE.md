# Authentication & Security Guide

NEXUS AI implements server-verified zero-cost authentication using Express, Node.js `crypto`, `node:sqlite`, and optional Google OAuth 2.0. No paid auth provider or billing account is required.

## Core Security Controls

1. **Password Hashing & Lockout (`backend/src/services/securityService.ts`)**
   - Passwords require ≥ 10 characters (upper, lower, digit) and are hashed with OWASP-grade `crypto.scrypt` (`N=16384, r=8, p=1`, 16-byte random salt, 64-byte key) and compared with `crypto.timingSafeEqual`.
   - 5 consecutive failed logins trigger a 15-minute account lock (`locked_until`).
2. **HttpOnly Sessions & CSRF Protection**
   - Session tokens are 256-bit random values stored hashed (`sha256Hex`) in SQLite (`sessions` table) and issued in `HttpOnly`, `SameSite=None; Secure` (HTTPS) or `SameSite=Lax` (local HTTP) cookies.
   - `requireCsrfOrigin` validates `Origin` against the server origin, host/forwarded-host, and `CORS_ORIGIN` allowlist (with `X-Requested-With: NEXUS-AI`).
3. **Google OAuth 2.0 Popup Flow**
   - `GET /api/auth/google/url` creates a CSRF state + cookie-bound `sha256` nonce (`oauth_state_nonce`, path `/auth/callback`) and dynamically computes `redirect_uri` from `APP_URL` or request proxy headers via `getGoogleRedirectUri(req)`.
   - `/auth/callback` exchanges the code, matches/creates the user in `oauth_accounts`, issues a session cookie, and posts `OAUTH_AUTH_SUCCESS` only to validated opener origins (`getExpectedOrigin()` / `CORS_ORIGIN`).
   - When the SPA is served as static files without `VITE_API_BASE_URL` pointing at a backend, `AuthContext` detects HTML fallback (`backendAvailable = false`) and guides the user rather than throwing JSON parse errors.
4. **Two-Factor Authentication (RFC 6238 TOTP MFA)**
   - Built-in Base32 secret generator, QR code data URI (`qrcode`), `SHA1` 30-second TOTP verification (±1 step drift window), and 8 hashed single-use backup codes.
5. **Role-Based Access Control (RBAC)**
   - Shared role definitions in `shared/types/auth.ts`: `visitor`, `individual_user`, `business_supplier`, `analyst`, `reviewer`, `administrator`.
   - Public registration only allows `individual_user` or `business_supplier`. Initial administrator creation via `/api/auth/bootstrap-admin` permanently locks once one administrator exists.
