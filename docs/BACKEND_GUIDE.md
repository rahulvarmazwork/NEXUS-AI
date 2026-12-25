# Backend Guide

The backend is an Express 4 TypeScript application bootstrapped from root `server.ts` and implemented inside `backend/src/`.

## Architecture Layers

1. **Root Entrypoint (`/server.ts`)**
   - Calls `getDb()` to initialize SQLite tables and pragmas (`WAL`, `foreign_keys = ON`, `busy_timeout = 5000`).
   - Instantiates the Express app via `createApp()` (`backend/src/app.ts`).
   - Mounts Vite middleware in development (`NODE_ENV !== 'production'`) or serves built static files from `dist/` in production.
2. **Configuration (`backend/src/config/`)**
   - `environment.ts`: Port (`3000`), `AUTH_DB_PATH`, `UPLOAD_STORAGE_DIR`, `ADMIN_BOOTSTRAP_PASSCODE`, and session/token TTL constants.
   - `database.ts`: SQLite connection singleton, directory provisioning for `avatars/` and `documents/`, `ensureWorkspaceRow()`, `writeAuthAudit()`, and `countAdministrators()`.
   - `cors.ts`: Strict allowlist (`CORS_ORIGIN` / `FRONTEND_URL`), dynamic `getAppUrl(req)`, `getGoogleRedirectUri(req)`, and `isAllowedRequestOrigin()` CSRF checks.
3. **Middleware (`backend/src/middleware/`)**
   - `securityHeaders.ts`: Sets `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and allowlisted CORS headers with `Access-Control-Allow-Credentials: true`.
   - `authMiddleware.ts`: `requireAuth`, `requireRole(...roles)`, and `requireCsrfOrigin`.
4. **Services (`backend/src/services/`)**
   - `securityService.ts`: `scrypt` password hashing, RFC 6238 TOTP MFA & backup codes, sliding-window rate limiter, `safeResolveInside()` path confinement, EICAR/binary executable/PDF action scanner, and avatar PNG/JPEG/WebP magic-byte verification (SVG blocked).
   - `sessionService.ts`: Opaque 256-bit tokens hashed with SHA-256 in `sessions`, device parsing, and anomalous IP/device login detection.
   - `oauthService.ts`: CSRF-safe state + cookie-bound `sha256` nonce storage and sanitized OAuth callback HTML.
   - `mailerService.ts`: Optional Nodemailer SMTP delivery with zero-cost local preview fallback when SMTP vars are unset.
5. **Routes (`backend/src/routes/`)**
   - Split cleanly by domain: `authRoutes.ts`, `accountRoutes.ts`, `workspaceRoutes.ts`, `adminRoutes.ts`, `healthRoutes.ts`, and `aiRoutes.ts`.
