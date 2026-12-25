# NEXUS AI

### Government Tender & Market Intelligence Platform

> **See every tender. Know every clause. Trade every signal.**
> NEXUS AI is a zero-cost, full-stack intelligence platform for analyzing government tenders, checking bidder eligibility clause-by-clause, mapping supplier networks, and running AI-powered document analysis and market research — all from a single `server.ts` process.

![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22+-339933?logo=nodedotjs&logoColor=white)
![Cost](https://img.shields.io/badge/Cost-%E2%82%B90_(zero)-brightgreen)

---

## Tech stack at a glance

### Frontend (what the user sees)

| Thing used | Where it lives | What it does |
| --- | --- | --- |
| React 19 + TypeScript | `src/` | Builds every page and component of the app |
| Vite 8 | `vite.config.ts` | Bundles the frontend fast for dev and production |
| Tailwind CSS v4 | `src/styles/index.css` | All styling — colors, layout, responsive design |
| Recharts | `src/components/charts/` | Charts like candlesticks and analytics graphs |
| Lucide React | throughout `src/` | Icons (search, chart, shield, etc.) |
| React Router (custom `AppRouter`) | `src/routes/AppRouter.tsx` | Decides which page shows for each URL |
| `AuthContext` / `NexusContext` | `src/context/` | Remembers who is logged in and the workspace data |
| `apiClient.ts` | `src/services/apiClient.ts` | The only file that talks to the backend (`/api/*`) |
| `aiFallbackService.ts` | `src/services/` | Fake-but-smart demo answers when no backend is connected |

### Backend (the server)

| Thing used | Where it lives | What it does |
| --- | --- | --- |
| Node.js 22 + Express 4 | `server.ts`, `backend/src/app.ts` | Runs the API and serves the built frontend on port 3000 |
| `node:sqlite` (built-in) | `backend/src/config/database.ts` | Database — users, sessions, tenders, audit logs. No external DB needed |
| Cookie sessions | `backend/src/services/sessionService.ts` | Keeps users logged in securely (`httpOnly` cookies) |
| scrypt + TOTP MFA | `backend/src/services/securityService.ts` | Password hashing and Google-Authenticator-style 2FA |
| Google OAuth 2.0 | `backend/src/routes/authRoutes.ts`, `services/oauthService.ts` | "Continue with Google" login (optional — button hides if keys aren't set) |
| Nodemailer | `backend/src/services/mailerService.ts` | Sends verification/password emails via any free SMTP |
| Base64 document uploads | `backend/src/routes/workspaceRoutes.ts` | Accepts tender docs into `local_uploads/` with sha256 hashing + magic-byte checks |

### AI engine (the brains)

| Thing used | Where it lives | What it does |
| --- | --- | --- |
| Ollama (`llama3.2:3b`) | `ai-engine/llm/ollamaClient.ts` | Local LLM — answers questions about tenders for ₹0 |
| `tenderExtractor` | `ai-engine/document-processing/` | Pulls clauses, EMD amounts, deadlines out of tender docs |
| `documentQa` | `ai-engine/rag/` | Retrieval Q&A — finds the exact lines in a document to cite |
| `marketAnalyzer` | `ai-engine/services/` | Compares companies, ratios, FII/DII flows for market questions |
| `aiOrchestrator` | `ai-engine/services/` | The conductor — routes each AI request to the right tool |
| Deterministic fallback | `ai-engine/` + `src/services/aiFallbackService.ts` | Rule-based answers when Ollama isn't running — still ₹0 |

### Storage & infra

| Thing | Where | What it does |
| --- | --- | --- |
| SQLite file | `data/nexus_auth.db` | All persistent data (auto-created on first run) |
| Local disk | `local_uploads/` (`UPLOAD_STORAGE_DIR`) | Uploaded tender documents and avatars |
| Docker Compose | `docker-compose.yml` | Optional local PostgreSQL container |
| dotenv | `server.ts` line 1 | Loads `.env` config at startup |

---

## What it does

| Domain | Capabilities |
| --- | --- |
| **Tenders & Procurement** | Tender explorer, opportunity radar, RFQ inbox, quotations, projects, clause-level eligibility checks, document Q&A assistant |
| **Companies & Suppliers** | Company profiles, supplier network mapping, bill-of-materials intelligence, impact graph |
| **Trader Terminal** | Candlestick charts, technical indicators (EMA, RSI), FII/DII flows, F&O analytics, risk calculator, scanner & news, AI trading assistant, portfolio journal |
| **Analytics Lab** | Forecast lab, market impact analysis, risk simulations |
| **Watchlist** | Personalized tender/company watchlists and alerts |
| **AI Engine** | Tender document extraction, cited Q&A, eligibility reviews, market analysis, news summaries — via local Ollama or a deterministic ₹0 fallback |
| **Accounts & Security** | Email/password auth, TOTP MFA + backup codes, session management, login anomaly detection, role-based access (individual / business supplier / administrator) |

---

## Architecture

```
 Browser (React 19 SPA)
 ┌──────────────────────────────────────────────┐
 │ Pages & Components (Tailwind CSS v4)          │
 │ AuthContext / NexusContext  (state)           │
 │ apiClient.ts  →  apiUrl() / readApiJson()     │
 │ aiFallbackService.ts  (static demo mode)      │
 └──────────────────┬───────────────────────────┘
                    │  /api/*  (same origin, cookie session)
                    ▼
 server.ts — Express 4 on Node 22
 ┌──────────────────────────────────────────────┐
 │ Middleware: security headers · auth · CSRF    │
 │ Routes: auth · account · admin · ai ·         │
 │         workspace · health                    │
 │ Services: session · security (scrypt/TOTP) ·  │
 │           oauth · mailer                      │
 │ SQLite (node:sqlite) → data/nexus_auth.db     │
 │ local_uploads/  (UPLOAD_STORAGE_DIR)          │
 └──────────────────┬───────────────────────────┘
                    ▼
 ai-engine/
   tenderExtractor · documentQa (RAG) · marketAnalyzer
        └──► aiOrchestrator ──► Ollama (llama3.2:3b, local, ₹0)
                              └──► deterministic fallback (₹0)

 Optional: Google OAuth 2.0  (/auth/callback)
```

### Request lifecycle (AI analysis)

```
User ──► POST /api/ai/tender/analyze (file upload)
          │
          ▼
Express: security headers → CSRF origin check → session auth
          │
          ▼
aiOrchestrator.analyzeTenderDocument()
          │
          ├── tenderExtractor: clauses, EMD, deadlines, eligibility rules
          ├── documentQa: chunk → retrieve → cite
          └── marketAnalyzer: comparables, ratios, flows
          │
          ▼
   LLM available? ──yes──► Ollama chat completion ──► structured JSON
        │
        └──no──► rule-based fallback (extractive, cited, ₹0)
          │
          ▼
   JSON response: answer + citations + risk flags + disclaimers
```

---

## Component map — frontend (`src/`)

- **Shell & routing** — `App.tsx`, `routes/AppRouter.tsx`, `components/layout/AppShell.tsx`, `components/common/` (`LiveClock`, `CookieConsentBanner`, `MotionPrimitives`, `Primitives`)
- **State** — `context/AuthContext.tsx` (sessions, MFA, OAuth popup), `context/NexusContext.tsx` (workspace data)
- **Auth UI** — `components/auth/AuthGate.tsx`, `ContinueWithGoogleButton.tsx`, `pages/Authentication/AuthPages.tsx` (login/register/MFA), `AccountPage.tsx` (profile, security, connected accounts), `WorkspacePage.tsx` (onboarding)
- **Tenders** — `pages/Tenders/`: `TendersPage`, `OpportunitiesPage`, `RfqInboxPage`, `QuotationsPage`, `ProjectsPage`, `EligibilityPage`, `DocumentAssistantPage`
- **Companies** — `pages/Companies/`: `CompaniesPage`, `SuppliersPage`, `MaterialsPage`
- **Trader** — `pages/Trader/`: `TraderTerminalPage`, `TraderChartsPage`, `components/charts/CandlestickChartView`, `FiiDiiPage`, `FnoPage`, `RiskCalculatorPage`, `ScannerAndNewsPage`, `AiTradingAssistantPage`, `PortfolioJournalPage`
- **Analytics** — `pages/Analytics/`: `ForecastLabPage`, `ImpactGraphPage`
- **Other** — `pages/Dashboard/DashboardPage.tsx`, `pages/Watchlist/PersonalPages.tsx`, `pages/Settings/` (admin pages), `pages/Home/` (landing, privacy)
- **Services** — `services/apiClient.ts` (HTTP layer), `aiService.ts`, `aiFallbackService.ts` (browser-side demo fallback)
- **Utils** — `utils/technicals.ts` (EMA/RSI), `riskCalculator.ts`, `formatters.ts`

### Backend modules (`backend/src/`)

| Layer | Files | Responsibility |
| --- | --- | --- |
| `config/` | `cors.ts` `database.ts` `environment.ts` | Origin allowlist, CSRF checks, SQLite init & migrations, env constants |
| `middleware/` | `authMiddleware.ts` `securityHeaders.ts` | Session resolution, `requireAuth`, `requireCsrfOrigin`, hardened headers |
| `routes/` | `authRoutes` `accountRoutes` `adminRoutes` `aiRoutes` `workspaceRoutes` `healthRoutes` | REST endpoints for auth/OAuth/MFA, profile & sessions, admin RBAC, AI tools, workspace CRUD, health |
| `services/` | `sessionService` `securityService` `oauthService` `mailerService` | Cookie sessions, scrypt hashing, TOTP (RFC 6238) + backup codes, OAuth state/nonce, transactional email |

### AI engine pipeline (`ai-engine/`)

```
 Tender PDF / text (local_uploads)
        │
        ├──► tenderExtractor ──► clauses · EMD · deadlines · eligibility
        └──► documentQa ──────► chunk → retrieve → cite
                                    ▲
                              user question
                                    │
 marketAnalyzer ──► comparables · ratios · flows
        │
        ▼
   aiOrchestrator
        │
        ▼
   LLM available? ──yes──► Ollama llama3.2:3b ──┐
        │                                     ▼
        └──no──► rule-based fallback ──► JSON: answer + citations + risk flags
        (extractive · cited · ₹0)
```

**Zero-cost guarantee:** paid cloud AI stays disabled unless *both* `AI_PROVIDER="gemini"` and `ALLOW_PAID_CLOUD_AI="true"` are set. Everything else runs on local SQLite, local disk, and local Ollama (or the deterministic fallback).

---

## Security model

- **Passwords:** scrypt hashing with per-user salt — never plaintext, never logged
- **Sessions:** opaque tokens, `httpOnly`/`SameSite` cookies, 7-day TTL, per-device session list + revoke
- **MFA:** RFC 6238 TOTP (SHA-1, 30s window ±1 step), QR provisioning, 8 single-use hashed backup codes
- **OAuth:** Google OAuth 2.0 authorization-code flow with CSRF state + cookie-bound nonce; optional account linking
- **CSRF:** `requireCsrfOrigin` validates `Origin` against server origin, host headers, and `CORS_ORIGIN` allowlist
- **Rate limiting:** per-IP + per-email buckets on login, register, bootstrap, MFA
- **Lockout:** 5 failed logins → 15-minute lock; suspicious-login heuristics (new IP/UA) flag sessions
- **Audit:** `auth_audit` + `login_events` tables record every auth action
- **Uploads:** magic-byte validation, path confinement, size limits

---

## Quick start

```bash
npm install
cp .env.example .env     # then edit .env
npm run dev              # http://localhost:3000
```

### Useful scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Express + Vite middleware dev server on port 3000 |
| `npm run build` | Production SPA bundle → `dist/` |
| `npm start` | `node server.ts` — serves API + built SPA (Node 22+) |
| `npm run lint` | `tsc --noEmit` typecheck across the whole repo |
| `npm test` | Backend & AI engine test suite (`tests/`) |

### Optional services (all ₹0)

```bash
ollama pull llama3.2:3b && ollama serve   # local LLM for AI features
docker compose up -d                      # local PostgreSQL (optional)
```

---

## Configuration (`.env`)

| Variable | Purpose |
| --- | --- |
| `PORT` | Server port (default `3000`) |
| `AI_PROVIDER` / `OLLAMA_BASE_URL` / `OLLAMA_MODEL` | Local LLM settings (default `ollama` / `llama3.2:3b`) |
| `ALLOW_PAID_CLOUD_AI` | Hard billing lock — keep `"false"` for ₹0 |
| `AUTH_DB_PATH` | SQLite database path (`./data/nexus_auth.db`) |
| `UPLOAD_STORAGE_DIR` | Local file upload directory |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional Google OAuth (button auto-hides when unset) |
| `SMTP_*` | Optional free SMTP for verification/reset emails (local preview mode otherwise) |
| `APP_URL` / `CORS_ORIGIN` / `VITE_API_BASE_URL` | Only needed for split frontend/backend deployments |
| `ADMIN_BOOTSTRAP_PASSCODE` | Optional passcode for first-run admin claim |

Full reference: [`docs/ENVIRONMENT_VARIABLES.md`](docs/ENVIRONMENT_VARIABLES.md)

---

## Documentation

| Guide | Contents |
| --- | --- |
| [Project Structure](docs/PROJECT_STRUCTURE.md) | File-by-file layout |
| [Frontend Guide](docs/FRONTEND_GUIDE.md) | React architecture & state |
| [Backend Guide](docs/BACKEND_GUIDE.md) | Express layers & conventions |
| [API Documentation](docs/API_DOCUMENTATION.md) | Every endpoint |
| [Authentication Guide](docs/AUTHENTICATION_GUIDE.md) | Sessions, MFA, OAuth flows |
| [Database Guide](docs/DATABASE_GUIDE.md) | SQLite schema & migrations |
| [AI Engine Guide](docs/AI_ENGINE_GUIDE.md) | Pipelines & fallbacks |
| [Deployment Guide](docs/DEPLOYMENT_GUIDE.md) | Single-origin & split deploys |

---

## Roadmap

- [ ] GeM / CPPP tender feed connectors with scheduled sync
- [ ] OCR pipeline for scanned tender PDFs (Tesseract.js, local)
- [ ] Vector-store RAG over uploaded document libraries
- [ ] Price-vs-EMD benchmark analytics across historical tenders
- [ ] WebSocket live price feed for the trader terminal
- [ ] Optional paid-AI gateway behind the existing billing lock

---

<p align="center">
  <sub>Built for procurement teams, suppliers, and analysts who refuse to pay per-token for intelligence.</sub>
</p>
