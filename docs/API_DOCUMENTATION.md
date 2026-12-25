# API Documentation

All authenticated endpoints use `HttpOnly` session cookies (`nexus_session`) and enforce CSRF origin verification (`Origin` or `X-Requested-With: NEXUS-AI`) on state-changing requests.

## Health & Infrastructure

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Public | Returns service status, AI provider mode (`ollama` vs fallback), Ollama reachability, and DB mode |
| `GET` | `/api/v1/infra/status` | Public | Reports zero-cost billing lock flags and schema paths |

## Authentication (`/api/auth/*` & `/auth/callback`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/auth/config` | Public | Safe public config (`googleConfigured`, `smtpConfigured`, `needsInitialAdmin`, `googleRedirectUri`) |
| `POST` | `/api/auth/bootstrap-admin` | Public (1st run) | Claims initial `administrator` account; permanently locks once an admin exists |
| `POST` | `/api/auth/register` | Public | Creates `individual_user` or `business_supplier` account (admin/reviewer escalation blocked) |
| `POST` | `/api/auth/login` | Public | Verifies password, enforces 5-attempt lockout, flags suspicious logins, or returns MFA challenge |
| `POST` | `/api/auth/login/mfa` | Public | Completes TOTP 6-digit or single-use backup code verification |
| `GET` | `/api/auth/google/url` | Public / Authed (`mode=link`) | Issues state/nonce cookie and returns Google OAuth consent URL |
| `GET` | `/auth/callback` | Public | Exchanges Google authorization code, creates/links account, sets session cookie, notifies opener |
| `GET` | `/api/auth/me` | Optional Cookie | Returns `{ authenticated, user, currentSessionId, connectedProviders, suspiciousEvents7d }` |
| `POST` | `/api/auth/logout` | Cookie | Revokes current session in SQLite and clears session cookie |
| `POST` | `/api/auth/logout-all` | Required | Revokes all active sessions for the current user |
| `POST` | `/api/auth/verify-email` | Public | Marks email verified from single-use 24h verification token |
| `POST` | `/api/auth/resend-verification` | Required | Sends/previews new email verification token (rate-limited) |
| `POST` | `/api/auth/forgot-password` | Public | Generates 30-minute single-use password reset token |
| `POST` | `/api/auth/reset-password` | Public | Resets password, clears lockouts, and revokes all prior sessions |

## Account Management (`/api/account/*`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `PUT` | `/api/account/profile` | Required | Updates editable profile fields (`fullName`, `phone`, `companyName`, `businessCategory`) |
| `POST` | `/api/account/photo` | Required | Magic-byte validates PNG/JPEG/WebP (≤ 2 MB) and stores in `avatars/` |
| `GET` | `/api/account/photo/:fileName` | Public (validated name) | Serves validated avatar image |
| `DELETE` | `/api/account/photo` | Required | Clears user avatar URL |
| `POST` | `/api/account/password` | Required | Updates password and revokes other device sessions |
| `POST` | `/api/account/mfa/setup` | Required | Generates TOTP secret, QR data URL, and 8 single-use backup codes |
| `POST` | `/api/account/mfa/enable` | Required | Confirms 6-digit TOTP code and activates MFA |
| `POST` | `/api/account/mfa/disable` | Required | Verifies password + TOTP/backup code to disable MFA |
| `GET` | `/api/account/sessions` | Required | Lists active non-revoked sessions |
| `DELETE` | `/api/account/sessions/:sessionId` | Required | Revokes a specific session |
| `GET` | `/api/account/login-history` | Required | Returns recent 40 login events with anomaly flags |
| `DELETE` | `/api/account/oauth/google` | Required | Unlinks Google OAuth (blocked if user has no password set) |
| `POST` | `/api/account/delete-request` | Required | Submits or cancels an account deletion request |

## Private Workspace & Documents (`/api/workspace/*`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/workspace` | Required | Returns saved tenders, projects, companies, watchlists, alerts & reports |
| `PUT` | `/api/workspace` | Required | Zod-validated update of workspace JSON arrays for `req.authUser.id` |
| `GET` | `/api/workspace/documents` | Required | Lists uploaded documents scoped strictly to current user |
| `POST` | `/api/workspace/documents` | Required | Validates extension, magic bytes, binary headers, EICAR & PDF actions (≤ 5 MB) |
| `GET` | `/api/workspace/documents/:docId/download` | Required | Streams attachment download strictly for owner `user_id` |
| `DELETE` | `/api/workspace/documents/:docId` | Required | Removes stored file and database record for owner `user_id` |

## Administration & Review (`/api/admin/*`, `/api/review/*`)

| Method | Path | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/api/admin/users` | `administrator` | Lists registered users |
| `PATCH` | `/api/admin/users/:userId/role` | `administrator` | Updates user role (blocks demoting the last admin) |
| `PATCH` | `/api/admin/users/:userId/verify` | `administrator` | Admin toggle for `emailVerified` |
| `GET` | `/api/admin/deletion-requests` | `administrator` | Lists user deletion requests |
| `PATCH` | `/api/admin/deletion-requests/:requestId` | `administrator` | Approves deletion (purges files/rows) or cancels |
| `GET` | `/api/admin/auth-audit` | `administrator`, `reviewer` | Reads immutable `auth_audit_logs` |
| `GET` | `/api/review/status` | `administrator`, `reviewer` | Role check endpoint for review queue |

## Zero-Cost AI Endpoints (`/api/v1/*`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/documents/analyze` | Public | Structured extraction of IDs, dates, EMD, clauses & BOQ items (Ollama → local regex fallback) |
| `POST` | `/api/v1/assistant/query` | Public | Cited document Q&A (`"Not found in this document."` when absent) |
| `POST` | `/api/v1/eligibility/review` | Public | Clause-by-clause readiness action summary |
| `POST` | `/api/v1/trader/ask` | Public | Snapshot-grounded bullish/bearish/neutral/risk analysis |
| `POST` | `/api/v1/trader/news-summary` | Public | Disclosure context explainer without price guarantees |
