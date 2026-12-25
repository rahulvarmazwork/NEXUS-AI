# NEXUS AI

### Government Tender & Market Intelligence Platform

NEXUS AI connects government procurement tenders, supplier networks, and listed-company market data into one zero-cost platform. It helps procurement teams discover tenders, check bidder eligibility clause-by-clause, analyze tender documents with AI, map company relationships, and run market/trading research — all from a single Node.js process with no paid API dependencies.

| | |
| --- | --- |
| **Live Demo** | [https://nexus-ai-5icc.onrender.com](https://nexus-ai-5icc.onrender.com) |
| **Repository** | [github.com/rahulvarmazwork/NEXUS-AI](https://github.com/rahulvarmazwork/NEXUS-AI) |
| **Docs** | [`docs/`](docs/) — 9 in-depth guides |
| **Issues** | [github.com/rahulvarmazwork/NEXUS-AI/issues](https://github.com/rahulvarmazwork/NEXUS-AI/issues) |

![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22+-339933?logo=nodedotjs&logoColor=white)
![Bun](https://img.shields.io/badge/Bun-1.x-f9f1e1?logo=bun&logoColor=black)
![Deploy](https://img.shields.io/badge/Deploy-Render-46E3B7?logo=render&logoColor=white)

---

## Table of Contents

- [About the Project](#about-the-project)
- [Feature Documentation](#feature-documentation)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [System Architecture](#system-architecture)
- [How the Application Works](#how-the-application-works)
- [Installation & Local Development](#installation--local-development)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [AI & Document Intelligence](#ai--document-intelligence)
- [Database & Data Persistence](#database--data-persistence)
- [Security](#security)
- [Deployment (Render)](#deployment-render)
- [Screenshots](#screenshots)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)

---

## About the Project

### What is NEXUS AI?

NEXUS AI is a full-stack government tender and market intelligence platform. It combines four things that usually live in separate tools:

1. A **tender intelligence** workspace — browse tenders, check eligibility against your company profile, track RFQs and quotations.
2. An **AI document assistant** — upload or paste a tender notice and get extracted clauses, deadlines, EMD requirements, eligibility rules, and cited answers.
3. **Company & supplier intelligence** — profiles, supplier network graph, bill-of-materials data, impact analysis.
4. A **trader terminal** — candlestick charts, technical indicators, FII/DII flows, F&O snapshots, risk calculator, and a rule-based market assistant.

### Why it was developed

Indian government procurement (GeM, CPPP tenders) is fragmented: notices are scattered PDFs, eligibility rules are buried in clauses, and suppliers manually cross-check hundreds of documents. NEXUS AI was built to make that pipeline searchable, analyzable, and — importantly — **free to run**. Every feature works at ₹0 using local infrastructure (SQLite, local disk, local Ollama or a deterministic fallback).

### What problems it solves

- **Tender discovery** — centralized explorer instead of checking multiple portals
- **Eligibility risk** — clause-by-clause checks against a business profile before you bid
- **Document drudgery** — AI extracts deadlines, EMD, and requirements from raw tender text
- **Supplier research** — network graph and company profiles in one place
- **Market context** — technicals, FII/DII flows, and news summaries alongside procurement data

### Who can use it

- **Businesses & suppliers** bidding on government tenders
- **Procurement teams** tracking opportunities and vendors
- **Analysts & traders** using the market intelligence modules
- **Administrators** managing users, roles, and audit logs

### How it works (simple version)

```
You open the app ──► browse tenders / upload a document
                          │
                          ▼
              React frontend (src/)
                          │  /api/* calls, cookie session
                          ▼
              Express backend (backend/src/)
              auth · RBAC · rate limits · CSRF checks
                          │
              ┌───────────┴────────────┐
              ▼                        ▼
      SQLite (users, sessions,     ai-engine/
      documents, audit)           extractor → RAG Q&A
                                   → market analyzer
                                   → Ollama LLM (optional)
                                   → deterministic fallback (₹0)
```

### What makes it different

- **Zero-cost by design** — `ALLOW_PAID_CLOUD_AI=false` is a hard billing lock; paid cloud AI cannot be invoked accidentally
- **Honest AI** — every AI answer carries citations back to source lines, and deterministic fallbacks produce real extracted data rather than hallucinated text
- **Self-hostable** — one `server.ts` process serves API + built frontend; SQLite needs no database server
- **Security-first auth** — scrypt passwords, TOTP MFA, session management, audit logs, rate limiting

---

## Feature Documentation

Status legend: ✅ fully implemented · 🟡 partially implemented · 📋 planned

### A. Tender Intelligence — ✅

| Feature | What it does | Where |
| --- | --- | --- |
| Tender explorer | Browse/search tender records with filters | `src/pages/Tenders/TendersPage.tsx` |
| Opportunities radar | Surfaces relevant open tenders for your profile | `OpportunitiesPage.tsx` |
| RFQ inbox | Manage incoming requests for quotation | `RfqInboxPage.tsx` |
| Quotations | Track quotation lines and status | `QuotationsPage.tsx` |
| Projects | Government project portfolio view | `ProjectsPage.tsx` |

Data source: bundled dataset in `src/data/mockDatabase.ts` (`INITIAL_TENDERS`, `INITIAL_PROJECTS`, `INITIAL_RFQS`, …). Tender/market data is a curated demo dataset — live government feed connectors are on the roadmap.

### B. AI Assistant — ✅

| Feature | Endpoint | What it does |
| --- | --- | --- |
| Document analysis | `POST /api/v1/documents/analyze` | Extract clauses, deadlines, EMD, eligibility rules from tender text |
| Tender Q&A | `POST /api/v1/assistant/query` | Ask questions about an uploaded document; answers include cited lines |
| Eligibility review | `POST /api/v1/eligibility/review` | Clause-by-clause pass/fail review against a company profile |
| Trader assistant | `POST /api/v1/trader/ask` | Market questions with verification-status tags |
| News summary | `POST /api/v1/trader/news-summary` | Summarizes market announcements with source citations |

Pages: `DocumentAssistantPage.tsx`, `EligibilityPage.tsx`, `AiTradingAssistantPage.tsx`.

### C. RAG Document Intelligence — 🟡

`ai-engine/rag/documentQa.ts` implements a lightweight retrieve-and-cite pipeline: documents are split into located chunks, queries are matched against them, and answers quote the matching lines. This is **lexical retrieval with citations — not vector embeddings**. A true vector-store RAG is planned (see Roadmap).

### D. Company Intelligence — ✅

| Feature | What it does |
| --- | --- |
| Company profiles | Listed-company financials, ratios, classifications (`CompaniesPage.tsx`) |
| Supplier network | Supplier directory + relationship graph (`SuppliersPage.tsx`, `ImpactGraphPage.tsx`) |
| Materials/BOM | Bill-of-materials series data (`MaterialsPage.tsx`) |

### E. Historical Contract Analysis — 🟡

Award/winner data exists in the bundled dataset and surfaces in tender detail views, but there is no dedicated historical-award analytics module yet.

### F. Trading & Market Intelligence — ✅

| Feature | What it does |
| --- | --- |
| Trader terminal | Instrument browser with live-ish candlestick charts (`TraderTerminalPage.tsx`, `TraderChartsPage.tsx`, `CandlestickChartView.tsx`) |
| Technicals | EMA/RSI and indicator math in `src/utils/technicals.ts` + `ai-engine` market analyzer |
| FII/DII flows | Daily/weekly/monthly institutional flow tables (`FiiDiiPage.tsx`) |
| F&O analytics | Option chain snapshots, build-FnO snapshot tooling (`FnoPage.tsx`) |
| Risk calculator | Position sizing / risk math (`RiskCalculatorPage.tsx`, `utils/riskCalculator.ts`) |
| Scanner & news | Market announcements feed (`ScannerAndNewsPage.tsx`) |
| Portfolio journal | Holdings and trade journal (`PortfolioJournalPage.tsx`) |

Chart data is generated deterministically by `src/data/traderData.ts` (`generateCandles`), clearly tagged `Verified` / `Delayed` / `Estimated`.

### G. User Authentication — ✅

Email/password registration and login, first-run admin bootstrap, email verification, password reset, optional TOTP MFA with backup codes, Google OAuth 2.0 (hidden until keys are configured), session list/revocation, suspicious-login detection.

### H. User Dashboard — ✅

`DashboardPage.tsx` aggregates KPIs; `PersonalPages.tsx` covers watchlists and personal alerts; `WorkspacePage.tsx` handles profile/workspace setup.

### I. Admin Dashboard — ✅

`AdminPages.tsx` + `AdminUsersPage.tsx`: user list, role management (administrator / reviewer / individual_user / business_supplier), email verification control, deletion-request approvals, auth audit log viewer.

### J. Security — ✅

See [Security](#security) — implemented: scrypt hashing, MFA, CSRF origin checks, rate limiting, lockouts, audit logs, upload validation, security headers.

### K. Document Management — ✅

Users upload documents via `POST /api/workspace/documents` (base64 JSON), stored under `UPLOAD_STORAGE_DIR` with sha256 hashing, magic-byte scanning, per-user listing, download, and delete.

---

## Technology Stack

### Frontend

| Technology | Why | Where |
| --- | --- | --- |
| React 19 + TypeScript | UI component model, type safety | `src/` |
| Vite 8 (Rolldown) | Fast dev server + optimized production build | `vite.config.ts` |
| Tailwind CSS v4 | Utility-first styling | `src/styles/index.css` |
| Recharts | Chart rendering (candlesticks, analytics) | `src/components/charts/`, trader pages |
| Lucide React | Icon set | throughout `src/` |
| Custom client-side router | Route state + auth guards in `src/routes/AppRouter.tsx` |
| React Context | Auth + workspace state | `src/context/AuthContext.tsx`, `NexusContext.tsx` |

### Backend

| Technology | Why | Where |
| --- | --- | --- |
| Node.js 22 (native TS) | Runs `.ts` directly, no build step for server | `server.ts`, `npm start` |
| Express 4 | HTTP routing/middleware | `backend/src/app.ts` |
| `node:sqlite` (`DatabaseSync`) | Built-in DB — zero external services | `backend/src/config/database.ts` |
| `cookie-parser` | Session cookie handling | `backend/src/` |
| Nodemailer | Transactional email via any SMTP | `backend/src/services/mailerService.ts` |
| Zod | Request validation | all route files |

### AI

| Technology | Why | Where |
| --- | --- | --- |
| Ollama (`llama3.2:3b` default) | Free local LLM — ₹0 inference | `ai-engine/llm/ollamaClient.ts` |
| Deterministic fallback | Extractive parsing when no LLM is reachable | `ai-engine/`, `src/services/aiFallbackService.ts` |
| Lexical RAG | Chunk → match → cite pipeline | `ai-engine/rag/documentQa.ts` |

**Not present (verified):** Firebase, LangChain, LangGraph, vector embeddings, paid cloud AI SDKs. Do not assume they exist — the AI layer is intentionally minimal and local.

### Data & storage

| Technology | Why | Where |
| --- | --- | --- |
| SQLite (WAL mode) | Auth, sessions, workspaces, documents, audit | `data/nexus_auth.db` (auto-created) |
| Local filesystem | Uploads + avatars | `local_uploads/` |
| `src/data/*.ts` | Bundled tender/company/trader datasets | `mockDatabase.ts`, `traderData.ts`, `sourcesRegistry.ts` |
| Docker Compose | Optional local PostgreSQL | `docker-compose.yml` (infra only — auth uses SQLite) |

### Tooling & deployment

| Technology | Purpose |
| --- | --- |
| Bun | Package manager (`bun install --frozen-lockfile`) |
| TypeScript `tsc --noEmit` | Typecheck (`npm run lint`) |
| `tsx --test` | Backend test suite (`npm test`, 6 tests) |
| Render | Production hosting via `render.yaml` blueprint |
| GitHub | Source repository |

---

## Project Structure

```
NEXUS-AI/
├── ai-engine/                     # AI pipelines (₹0 by default)
│   ├── document-processing/
│   │   └── tenderExtractor.ts     #   clause/EMD/deadline/eligibility extraction
│   ├── llm/
│   │   └── ollamaClient.ts        #   Ollama client + reachability check + billing lock
│   ├── rag/
│   │   └── documentQa.ts          #   chunk → retrieve → cite Q&A
│   └── services/
│       ├── aiOrchestrator.ts      #   routes each AI request to the right tool
│       └── marketAnalyzer.ts      #   comparables, ratios, FII/DII-aware analysis
│
├── backend/src/                   # Express backend
│   ├── app.ts                     #   app factory, mounts all routes
│   ├── config/
│   │   ├── cors.ts                #   origin allowlist, getAppUrl, OAuth redirect URI
│   │   ├── database.ts            #   SQLite init, migrations, audit writer
│   │   └── environment.ts         #   SERVER_CONFIG + AUTH_CONSTANTS
│   ├── middleware/
│   │   ├── authMiddleware.ts      #   requireAuth, requireRole, requireCsrfOrigin
│   │   └── securityHeaders.ts     #   hardened HTTP headers
│   ├── routes/
│   │   ├── authRoutes.ts          #   register/login/MFA/OAuth/email tokens
│   │   ├── accountRoutes.ts       #   profile, photo, password, MFA, sessions
│   │   ├── adminRoutes.ts         #   user/role/audit/deletion-request admin
│   │   ├── aiRoutes.ts            #   /api/v1/* AI endpoints
│   │   ├── workspaceRoutes.ts     #   workspace + document upload/download
│   │   └── healthRoutes.ts        #   /api/v1/health, /api/v1/infra/status
│   └── services/
│       ├── sessionService.ts      #   cookie sessions, login events, risk flags
│       ├── securityService.ts     #   scrypt, TOTP, tokens, rate limits, uploads
│       ├── oauthService.ts        #   Google OAuth state/nonce, callback HTML
│       └── mailerService.ts       #   SMTP sender + local preview fallback
│
├── database/
│   ├── migrations/001_sqlite_auth_init.ts   # SQLite schema migrations
│   └── schemas/schema.sql                   # reference schema (incl. Postgres DDL)
│
├── src/                           # React frontend
│   ├── components/
│   │   ├── auth/                  #   AuthGate, ContinueWithGoogleButton
│   │   ├── charts/                #   CandlestickChartView
│   │   ├── common/                #   LiveClock, CookieConsentBanner, primitives
│   │   └── layout/AppShell.tsx    #   nav shell + global data loading
│   ├── context/
│   │   ├── AuthContext.tsx        #   session state, OAuth popup, apiFetch
│   │   └── NexusContext.tsx       #   workspace datasets + mutations
│   ├── data/                      #   bundled demo datasets (tracked in git)
│   │   ├── mockDatabase.ts        #   tenders, projects, companies, suppliers…
│   │   ├── traderData.ts          #   instruments, candles, FII/DII, F&O, news
│   │   └── sourcesRegistry.ts     #   national/state tender source directory
│   ├── pages/                     #   one folder per product area
│   │   ├── Authentication/        #   login, register, MFA, account, workspace
│   │   ├── Dashboard/             #   home dashboard
│   │   ├── Tenders/               #   tenders, opportunities, RFQ, quotes, eligibility, AI assistant
│   │   ├── Companies/             #   companies, suppliers, materials
│   │   ├── Trader/                #   terminal, charts, FII/DII, F&O, risk, news, journal
│   │   ├── Analytics/             #   forecast lab, impact graph
│   │   ├── Watchlist/             #   personal watchlists/alerts
│   │   ├── Settings/              #   admin pages
│   │   └── Home/                  #   landing + privacy
│   ├── routes/AppRouter.tsx       #   route table + auth guards
│   ├── services/
│   │   ├── apiClient.ts           #   fetch wrapper, JSON/HTML fallback detection
│   │   ├── aiService.ts           #   typed AI API calls
│   │   └── aiFallbackService.ts   #   browser-side demo AI when backend absent
│   ├── utils/                     #   technicals, riskCalculator, formatters
│   └── types/index.ts             #   shared frontend types
│
├── shared/types/auth.ts           #   types used by BOTH frontend & backend
├── tests/backend/apiAndAi.test.ts #   node:test suite (6 tests)
├── docs/                          #   9 detailed guides (see Documentation)
├── public/                        #   static assets
├── data/                          #   runtime SQLite DB (gitignored)
├── local_uploads/                 #   runtime uploads (gitignored)
├── server.ts                      #   entrypoint: Express + Vite middleware/static
├── vite.config.ts                 #   Vite + Tailwind + manualChunks + asset copy
├── tsconfig.json                  #   TS config (bundler resolution, .ts imports)
├── package.json                   #   scripts + dependencies
├── bun.lock / package-lock.json   #   lockfiles (Bun authoritative for Render)
├── render.yaml                    #   Render blueprint (build/start/env)
├── docker-compose.yml             #   optional local Postgres
├── .env.example                   #   env template (never commit real .env)
└── README.md
```

---

## System Architecture

### A. Overall system

```
┌─────────────────────────────────────────────────────────────┐
│                    BROWSER (React 19 SPA)                    │
│  Pages · Components · AuthContext · NexusContext             │
│  apiClient.ts ──► /api/* (same-origin, cookie credentials)   │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP + session cookie
                           ▼
┌─────────────────────────────────────────────────────────────┐
│            server.ts — Express 4 (Node 22)                   │
│  securityHeaders → CSRF origin check → auth middleware       │
│  Routes: auth · account · admin · ai · workspace · health    │
│  Services: session · security(scrypt/TOTP) · oauth · mailer  │
└───────┬──────────────────────────────┬──────────────────────┘
        │                              │
        ▼                              ▼
┌───────────────┐            ┌─────────────────────┐
│ SQLite (WAL)  │            │ ai-engine/          │
│ data/*.db     │            │ orchestrator →      │
│ users·sessions│            │ extractor · RAG Q&A │
│ workspaces·   │            │ marketAnalyzer      │
│ documents·    │            └─────────┬───────────┘
│ audit         │                      │
└───────────────┘          ┌───────────┴───────────┐
                           ▼                       ▼
                    Ollama (optional)      Deterministic
                    llama3.2:3b, local     fallback (₹0)
```

### B. Frontend ↔ backend communication

```
Browser ──fetch(/api/...)──► apiClient.apiUrl()
   │                            │ VITE_API_BASE_URL unset → same-origin
   │                            ▼
   │                     Express route
   │                            │
   │              requireCsrfOrigin checks Origin/Host/X-Requested-With
   │                            │
   │                     requireAuth resolves session cookie
   │                            │
   │                            ▼
   │                     JSON response (or HTML → static-demo fallback)
   │
   └── apiFetch() adds X-Requested-With: NEXUS-AI + credentials: include
```

### C. Authentication flow

```
Register/Login ──► POST /api/auth/{register|login}
                        │ scrypt verify · rate limit · lockout counter
                        ▼
              session cookie (httpOnly, SameSite, 7-day TTL)
                        │
        ┌───────────────┼────────────────┐
        ▼               ▼                ▼
   Email verify    TOTP MFA         Suspicious-login
   token (24h)     challenge        heuristic flag
        │               │                │
        ▼               ▼                ▼
   /#/verify-    login/mfa code     audit + session badge
   email         → backup codes

Google OAuth (optional): GET /api/auth/google/url → Google →
/auth/callback → session cookie → postMessage to opener
```

### D. AI / document pipeline

```
Tender text (paste or uploaded doc)
      │
      ▼
tenderExtractor ──► clauses · EMD · deadline · eligibility flags
      │
documentQa ──► split into located chunks → match query → cite lines
      │
marketAnalyzer ──► comparables · ratios · flows context
      │
      ▼
aiOrchestrator ──► Ollama reachable? ──yes──► LLM JSON
                          │
                          └──no──► deterministic fallback (₹0)
      │
      ▼
JSON: { answer, citations[], verification tags, disclaimers }
```

### E. Deployment architecture

```
GitHub (main) ──push──► Render Blueprint (render.yaml)
                              │
                              ▼
                    Build: bun install --frozen-lockfile
                           bun run build   (vite → dist/)
                              │
                              ▼
                    Start: NODE_ENV=production npm start
                           node server.ts  (Node 22 native TS)
                              │
                              ▼
              Express serves /api/* + /auth/callback + dist/ SPA
              on ONE origin — no separate frontend host needed
```

---

## How the Application Works

1. **Open** https://nexus-ai-5icc.onrender.com (free tier may take ~30s to wake from sleep).
2. **First visit** → create the administrator account (one-time bootstrap; `needsInitialAdmin` in `/api/auth/config`).
3. **Sign in** with email/password, or register a new individual/business account.
4. **Dashboard** shows KPIs; the sidebar (AppShell) exposes all modules.
5. **Tenders** → pick a tender → review clauses → run the eligibility check against your business profile.
6. **AI assistant** → paste/upload tender text → get extraction, cited Q&A, eligibility review.
7. **Trader terminal** → select an instrument → candlestick chart + indicators + FII/DII context.
8. **Account page** → profile photo, password, MFA setup, sessions, connected accounts.
9. **Admin** (administrator role) → manage users, roles, audit log, deletion requests.

If the backend is unreachable (pure static hosting), the UI degrades to demo mode: AI answers come from `aiFallbackService.ts` and auth shows an explanatory banner instead of errors.

---

## Installation & Local Development

### Prerequisites

- **Node.js 22+** (server runs TypeScript natively) — https://nodejs.org
- **Bun 1.x** (package manager) — `npm i -g bun` or https://bun.sh
- **Git**
- Optional: **Ollama** (`ollama pull llama3.2:3b`) for real LLM answers
- Optional: **Docker** for the Postgres compose file (not required — auth uses SQLite)

### Setup

```bash
git clone https://github.com/rahulvarmazwork/NEXUS-AI.git
cd NEXUS-AI

bun install --frozen-lockfile    # or: npm install

# Windows PowerShell alternative:
# Copy-Item .env.example .env
cp .env.example .env             # macOS/Linux/Git Bash
```

Edit `.env` — for local dev the defaults mostly work; set `APP_URL=http://localhost:3000`.

### Run

```bash
bun run dev        # dev server: Express + Vite middleware → http://localhost:3000
bun run build      # production build → dist/
bun run start      # production: node server.ts serves API + dist/ on :3000
bun run lint       # tsc --noEmit typecheck
bun test           # backend test suite (tsx --test)
```

---

## Environment Variables

Never commit a real `.env` — `.gitignore` already excludes `.env*`.

| Variable | Required | Secret? | Purpose |
| --- | --- | --- | --- |
| `PORT` | auto | no | Server port (Render injects it; default 3000) |
| `NODE_ENV` | no | no | `production` enables static `dist/` serving |
| `AI_PROVIDER` | no | no | `ollama` (default) or `gemini` — gemini requires the lock below |
| `OLLAMA_BASE_URL` | no | no | Default `http://127.0.0.1:11434` |
| `OLLAMA_MODEL` | no | no | Default `llama3.2:3b` |
| `ALLOW_PAID_CLOUD_AI` | no | no | Hard billing lock — keep `"false"` for ₹0 |
| `GEMINI_API_KEY` | no | **yes** | Only read if paid AI is unlocked |
| `AUTH_DB_PATH` | no | no | SQLite file path, default `./data/nexus_auth.db` |
| `UPLOAD_STORAGE_DIR` | no | no | Upload dir, default `./local_uploads` |
| `APP_URL` | recommended | no | Public origin — used for email links & OAuth redirect |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | no | **yes** | Google OAuth; button auto-hides when unset |
| `ADMIN_BOOTSTRAP_PASSCODE` | no | yes-ish | Passcode protecting first-admin claim |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `SMTP_FROM` | no | **yes** | Real email delivery; empty = local preview mode |
| `PGHOST` `PGPORT` `PGDATABASE` `PGUSER` `PGPASSWORD` `DATABASE_URL` | no | **yes** | Postgres — informational only; auth uses SQLite |
| `VITE_API_BASE_URL` | no | no | Only for split frontend/backend hosting |
| `CORS_ORIGIN` / `FRONTEND_URL` | no | no | Extra allowed origins for split deployments |

Full reference: [`docs/ENVIRONMENT_VARIABLES.md`](docs/ENVIRONMENT_VARIABLES.md)

---

## API Reference

Base URL: same origin as the app (`/api/...`). All mutating endpoints require the `X-Requested-With: NEXUS-AI` header (CSRF) and `credentials: 'include'`.

### Auth

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/auth/config` | public | Feature flags: `googleConfigured`, `smtpConfigured`, `needsInitialAdmin`, `googleRedirectUri` |
| POST | `/api/auth/bootstrap-admin` | public* | Claim first admin account (*rate-limited; locks after first admin) |
| POST | `/api/auth/register` | public | Register user → session cookie + verification email |
| POST | `/api/auth/login` | public | Login → session cookie, or `mfaRequired` challenge |
| POST | `/api/auth/login/mfa` | public | Complete MFA with TOTP or backup code |
| GET | `/api/auth/google/url?mode=login\|link` | session for link | Get Google OAuth URL |
| GET | `/auth/callback` | — | OAuth redirect target (sets session, returns HTML postMessage) |
| GET | `/api/auth/me` | session | Current user, session id, connected providers |
| POST | `/api/auth/logout` / `logout-all` | session | Revoke session(s) |
| POST | `/api/auth/verify-email` · `resend-verification` | mixed | Email verification tokens |
| POST | `/api/auth/forgot-password` · `reset-password` | public | Password reset tokens |

### Account (session required)

`PUT /api/account/profile` · `POST|DELETE /api/account/photo` · `GET /api/account/photo/:fileName` · `POST /api/account/password` · `POST /api/account/mfa/setup|enable|disable` · `GET /api/account/sessions` · `DELETE /api/account/sessions/:id` · `GET /api/account/login-history` · `DELETE /api/account/oauth/google` · `POST /api/account/delete-request`

### Admin (administrator role)

`GET /api/admin/users` · `PATCH /api/admin/users/:id/role` · `PATCH /api/admin/users/:id/verify` · `GET /api/admin/deletion-requests` · `PATCH /api/admin/deletion-requests/:id` · `GET /api/admin/auth-audit` · `GET /api/review/status` (reviewer+)

### Workspace & documents (session required)

`GET|PUT /api/workspace` · `GET|POST /api/workspace/documents` · `GET /api/workspace/documents/:id/download` · `DELETE /api/workspace/documents/:id`

Document upload body: `{ "fileName": "...", "fileBase64": "...", "mimeType": "..." }` — validated by magic bytes + sha256.

### AI (`/api/v1/*`)

| Method | Endpoint | Body highlights | Returns |
| --- | --- | --- | --- |
| POST | `/api/v1/documents/analyze` | `documentText` or `pdfBase64`, `fileName` | extraction: clauses, EMD, deadlines, eligibility |
| POST | `/api/v1/assistant/query` | `question`, `documentText`/`pdfBase64` | answer + cited lines |
| POST | `/api/v1/eligibility/review` | `tenderTitle`, `authority`, `profile`, `clauseResults` | clause-by-clause verdicts |
| POST | `/api/v1/trader/ask` | `question`, `primaryContext`, `compareContext` | analysis with verification tags |
| POST | `/api/v1/trader/news-summary` | `headline`, `companyName`, `category`, `summary`, `source` | cited news summary |
| GET | `/api/v1/health` | — | `{ status, aiProvider, ollamaReachable, databaseMode }` |
| GET | `/api/v1/infra/status` | — | zero-cost/billing-lock status |

Full endpoint docs: [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md)

---

## AI & Document Intelligence

NEXUS AI's AI layer is deliberately small, local, and honest:

- **LLM (optional):** Ollama at `OLLAMA_BASE_URL` (default `llama3.2:3b`). If unreachable — which is always the case on Render's free tier — the engine silently uses the deterministic fallback.
- **Extraction:** `tenderExtractor.ts` uses rule-based parsing to pull clauses, EMD amounts, deadlines, and eligibility criteria from tender text — no LLM required.
- **RAG-style Q&A:** `documentQa.ts` chunks the document into located segments, matches the user's question against them, and returns answers that **quote the source lines**. There are no vector embeddings — retrieval is lexical.
- **Market analysis:** `marketAnalyzer.ts` computes comparables, ratios, and flow-aware commentary; results are tagged `Verified` / `Delayed` / `Estimated` / `Unverified`.
- **Orchestrator:** `aiOrchestrator.ts` is the single entry the routes call; it picks extractor/Q&A/analyzer and merges LLM output when available.
- **Billing lock:** paid cloud AI requires *both* `AI_PROVIDER="gemini"` and `ALLOW_PAID_CLOUD_AI="true"`. Neither is set by default.

**Works with zero config:** extraction, eligibility review, cited Q&A (fallback), market analysis, news summaries.
**Needs config:** richer LLM prose (run Ollama locally), real email delivery (SMTP), Google sign-in (OAuth keys).

```
Document ──► tenderExtractor ──► structured fields
     └──► documentQa ──► chunks → match → cited answer
              │
              ▼
     aiOrchestrator ──► Ollama? ──► LLM polish
              │                    └──► fallback: deterministic JSON
              ▼
     Response: answer + citations + verification tags + disclaimers
```

---

## Database & Data Persistence

### What lives where

| Data | Storage | Notes |
| --- | --- | --- |
| Users, passwords (scrypt), roles | SQLite `users` | auto-migrated on boot |
| Sessions, MFA challenges, tokens | SQLite `sessions`, `mfa_challenges`, `*_tokens` | 7-day session TTL |
| Login history, audit logs | SQLite `login_history`, `auth_audit_logs` | every auth event recorded |
| Workspaces, uploaded documents | SQLite `user_workspaces`, `user_documents` + files in `UPLOAD_STORAGE_DIR` | sha256 + magic-byte scanned |
| OAuth links | SQLite `oauth_accounts` | Google provider rows |
| Tenders, companies, traders, watchlists | **Bundled TS datasets** (`src/data/`) | ship with the frontend build |

Schema: `database/migrations/001_sqlite_auth_init.ts` (authoritative) and `database/schemas/schema.sql` (reference, includes Postgres DDL).

### ⚠️ Render free-tier persistence

Render's free filesystem is **ephemeral**: `data/nexus_auth.db` and `local_uploads/` reset on every deploy and spin-down restart. Accounts created on the live demo will disappear after a restart — this is expected on the free plan.

To persist data on Render you need either:
- a **paid instance with a persistent disk** mounted at `/data`, or
- an external database (e.g., Supabase free Postgres) — requires wiring `DATABASE_URL` into the auth layer, which is **not yet implemented** (SQLite is the only active auth store).

**Backup strategy (local):** copy `data/nexus_auth.db*` and `local_uploads/` — that's the entire state.

---

## Security

Implemented (verified in code):

- **Passwords:** scrypt with per-user salt (`securityService.ts`)
- **Sessions:** opaque tokens in `httpOnly`/`SameSite` cookies, 7-day TTL, per-device revoke
- **MFA:** RFC 6238 TOTP (SHA-1, ±1 step) + 8 hashed single-use backup codes
- **CSRF:** `requireCsrfOrigin` validates Origin against server origin, forwarded host, and `CORS_ORIGIN` allowlist; mutating routes also require `X-Requested-With: NEXUS-AI`
- **Rate limiting:** per-IP + per-email buckets on login/register/bootstrap/MFA/upload
- **Lockout:** 5 failed logins → 15-minute lock; ≥3 failures flagged suspicious
- **OAuth:** state parameter + cookie-bound `sha256` nonce, opener-origin validation on callback
- **Uploads:** magic-byte validation, path confinement, size limits, sha256 hashing
- **Headers:** `securityHeaders.ts` middleware (nosniff, referrer/permissions policy)
- **Audit:** `auth_audit_logs` + `login_history` record auth events and admin actions
- **Secrets:** all credentials via env vars; `.env*` gitignored

Recommendations (not yet implemented): CAPTCHA on public forms, IP allowlisting for admin, secrets-manager integration, dependency scanning in CI.

---

## Deployment (Render)

The Render service serves **both** the built frontend (`dist/`) and the Express backend on one origin — no separate frontend host required.

### One-click blueprint (current setup)

1. Push `main` to GitHub (this repo).
2. Render Dashboard → **New → Blueprint** → connect `rahulvarmazwork/NEXUS-AI`.
3. Render reads [`render.yaml`](render.yaml): Node 22, build `bun install --frozen-lockfile && bun run build`, start `npm start`, health check `/api/v1/health`, all env vars.
4. Wait for deploy → live at the assigned `*.onrender.com` URL.

### Manual service settings (equivalent)

| Setting | Value |
| --- | --- |
| Runtime | Node |
| Build command | `bun install --frozen-lockfile && bun run build` |
| Start command | `npm start` (i.e. `node server.ts`) |
| Health check path | `/api/v1/health` |
| Env | `NODE_VERSION=22`, `NODE_ENV=production`, `APP_URL=<your-url>` + optional vars above |

### After deploy

- Set `APP_URL=https://<your-app>.onrender.com` in Environment.
- Visit the URL → create the admin account (first-run bootstrap).
- Optional: add `GOOGLE_CLIENT_ID`/`SECRET` with redirect URI `https://<app>.onrender.com/auth/callback`.

### Updating

Every push to `main` can auto-deploy (enable Auto-Deploy) or use **Manual Deploy → Deploy latest commit**.

### Troubleshooting failed deploys

| Symptom | Cause → Fix |
| --- | --- |
| `lockfile had changes, but lockfile is frozen` | `bun.lock` out of sync → run `bun install` locally, commit `bun.lock` |
| `script "build" exited with code 1` | Check the **first** error line above the stack trace in logs; config errors appear first |
| `Could not resolve '../data/...'` | Files missing from git — check `git check-ignore <file>` and `.gitignore` depth rules |
| Site loads but API 404s | Service is static-only — ensure `server.ts` is the start command |
| Cold start delay | Free tier sleeps after ~15 min idle — first request takes ~30–60s |

---

## Screenshots

> 📸 Placeholder — drop real captures into `docs/screenshots/` and link them here:
>
> | Page | File |
> | --- | --- |
> | Landing | `docs/screenshots/landing.png` |
> | Login / Register | `docs/screenshots/auth.png` |
> | Dashboard | `docs/screenshots/dashboard.png` |
> | Tender detail + eligibility | `docs/screenshots/tender.png` |
> | AI document assistant | `docs/screenshots/ai-assistant.png` |
> | Trader terminal | `docs/screenshots/trader.png` |
> | Admin panel | `docs/screenshots/admin.png` |

---

## Testing

```bash
npm test           # tests/backend/apiAndAi.test.ts — 6 tests (tsx --test)
npm run lint       # tsc --noEmit across frontend, backend, ai-engine, tests
bun run build      # production build verification
```

Coverage includes: password hashing, TOTP, upload validation, CORS/CSRF origin allowlist, AI fallback correctness.

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `bun: command not found` | `npm i -g bun` or use `npm install` + `npm run dev` instead |
| `ERR_MODULE_NOT_FOUND` / unresolved imports | Run `bun install --frozen-lockfile`; check the file is committed (`git ls-files <path>`) — `.gitignore` depth rules can silently exclude folders |
| Port 3000 busy | `PORT=3001 bun run dev` |
| Google button missing | Expected — it renders only when `GOOGLE_CLIENT_ID`/`SECRET` are set |
| Emails not arriving | SMTP vars empty → tokens return in the API response (dev preview mode) |
| AI answers look generic | Ollama isn't running → deterministic fallback is active (check `/api/v1/health` → `ollamaReachable`) |
| Data vanished after restart | Render free disk is ephemeral — see [Database & Data Persistence](#database--data-persistence) |

---

## Contributing

1. Fork the repo and create a branch (`git checkout -b feat/your-feature`)
2. Keep changes minimal and consistent with existing conventions (compact code, no dead comments, Zod validation on new routes)
3. `bun run lint` and `bun test` must pass; `bun run build` must succeed
4. Never commit `.env`, secrets, `data/`, `local_uploads/`, or `dist/`
5. Open a PR against `main` with a clear description

## Documentation

| Guide | Contents |
| --- | --- |
| [Project Structure](docs/PROJECT_STRUCTURE.md) | File-by-file layout |
| [Frontend Guide](docs/FRONTEND_GUIDE.md) | React architecture & state |
| [Backend Guide](docs/BACKEND_GUIDE.md) | Express layers & conventions |
| [API Documentation](docs/API_DOCUMENTATION.md) | Full endpoint reference |
| [Authentication Guide](docs/AUTHENTICATION_GUIDE.md) | Sessions, MFA, OAuth |
| [Database Guide](docs/DATABASE_GUIDE.md) | Schema & migrations |
| [AI Engine Guide](docs/AI_ENGINE_GUIDE.md) | Pipelines & fallbacks |
| [Deployment Guide](docs/DEPLOYMENT_GUIDE.md) | Deploy options |
| [Environment Variables](docs/ENVIRONMENT_VARIABLES.md) | Every env var |

## License

No LICENSE file is currently included in this repository — treat the code as proprietary/all-rights-reserved unless the author adds one. Built for procurement teams, suppliers, and analysts who refuse to pay per-token for intelligence.
