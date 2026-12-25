# 🛰️ NEXUS AI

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

## ✨ What it does

| Domain | Capabilities |
| --- | --- |
| **🧾 Tenders & Procurement** | Tender explorer, opportunity radar, RFQ inbox, quotations, projects, clause-level eligibility checks, document Q&A assistant |
| **🏢 Companies & Suppliers** | Company profiles, supplier network mapping, bill-of-materials intelligence, impact graph |
| **📈 Trader Terminal** | Candlestick charts, technical indicators (EMA, RSI), FII/DII flows, F&O analytics, risk calculator, scanner & news, AI trading assistant, portfolio journal |
| **🔬 Analytics Lab** | Forecast lab, market impact analysis, risk simulations |
| **⭐ Watchlist** | Personalized tender/company watchlists and alerts |
| **🤖 AI Engine** | Tender document extraction, cited Q&A, eligibility reviews, market analysis, news summaries — via local Ollama or a deterministic ₹0 fallback |
| **🔐 Accounts & Security** | Email/password auth, TOTP MFA + backup codes, session management, login anomaly detection, role-based access (individual / business supplier / administrator) |

---

## 🏗️ Architecture

```mermaid
flowchart TB
    subgraph Client["🖥️ Browser (React 19 SPA)"]
        UI["Pages & Components<br/>(Tailwind CSS v4)"]
        AC["AuthContext / NexusContext"]
        API["apiClient.ts<br/>apiUrl() · readApiJson()"]
        FB["aiFallbackService.ts<br/>(static demo mode)"]
        UI --> AC --> API
        API -->|"/api/* same-origin"| SRV
        API -.->|"backend unreachable"| FB
    end

    subgraph Server["⚙️ server.ts — Express 4 (Node 22)"]
        MW["Middleware<br/>securityHeaders · auth · CSRF origin check"]
        RT["Routes<br/>auth · account · admin · ai · workspace · health"]
        SV["Services<br/>session · security (scrypt/TOTP) · oauth · mailer"]
        DB[("SQLite<br/>node:sqlite<br/>data/nexus_auth.db")]
        MW --> RT --> SV --> DB
    end

    subgraph AI["🧠 ai-engine/"]
        OLL["ollamaClient.ts<br/>LLM provider (₹0 local)"]
        EXT["tenderExtractor.ts<br/>document-processing"]
        QA["documentQa.ts<br/>RAG Q&A"]
        MKT["marketAnalyzer.ts"]
        ORCH["aiOrchestrator.ts"]
        OLL --> ORCH
        EXT --> ORCH
        QA --> ORCH
        MKT --> ORCH
    end

    UP["📁 local_uploads/<br/>UPLOAD_STORAGE_DIR"]

    RT --> AI
    SV --> UP
    RT -->|"/auth/callback"| GOOGLE["🔑 Google OAuth 2.0"]
```

### Request lifecycle

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant V as Vite Middleware / Express
    participant A as ai-engine
    participant L as Ollama (optional)
    participant F as Deterministic Fallback

    U->>V: GET /api/ai/tender/analyze (multipart)
    V->>V: security headers + CSRF origin check + session auth
    V->>A: aiOrchestrator.analyzeTenderDocument()
    A->>EXT: extract clauses, EMD, deadlines, eligibility rules
    alt Ollama reachable & AI_PROVIDER=ollama
        A->>L: chat completion (llama3.2:3b)
        L-->>A: structured JSON
    else Ollama down / static demo mode
        A->>F: extractive parser + cited chunks
        F-->>A: deterministic result (₹0)
    end
    A-->>V: JSON with citations & disclaimers
    V-->>U: 200 OK
```

---

## 🧩 Component map — frontend (`src/`)

```mermaid
mindmap
  root((NEXUS AI SPA))
    Shell
      AppShell layout
      AppRouter routes
      LiveClock
      CookieConsentBanner
    State
      AuthContext sessions/MFA/OAuth
      NexusContext workspace data
    Auth UI
      AuthGate
      ContinueWithGoogleButton
      AuthPages login/register/MFA
      AccountPage profile/security/connected accounts
      WorkspacePage onboarding
    Tenders
      TendersPage
      OpportunitiesPage
      RfqInboxPage
      QuotationsPage
      ProjectsPage
      EligibilityPage
      DocumentAssistantPage
    Companies
      CompaniesPage
      SuppliersPage
      MaterialsPage
    Trader
      TraderTerminalPage
      TraderChartsPage
      CandlestickChartView
      FiiDiiPage
      FnoPage
      RiskCalculatorPage
      ScannerAndNewsPage
      AiTradingAssistantPage
      PortfolioJournalPage
    Analytics
      ForecastLabPage
      ImpactGraphPage
    Misc
      DashboardPage
      PersonalPages watchlist
      AdminPages / AdminUsersPage
      LandingPage / PrivacyPolicyPage
    Services
      apiClient HTTP layer
      aiService
      aiFallbackService
    Utils
      technicals EMA/RSI
      riskCalculator
      formatters
```

### Backend modules (`backend/src/`)

| Layer | Files | Responsibility |
| --- | --- | --- |
| `config/` | `cors.ts` `database.ts` `environment.ts` | Origin allowlist, CSRF checks, SQLite init & migrations, env constants |
| `middleware/` | `authMiddleware.ts` `securityHeaders.ts` | Session resolution, `requireAuth`, `requireCsrfOrigin`, hardened headers |
| `routes/` | `authRoutes` `accountRoutes` `adminRoutes` `aiRoutes` `workspaceRoutes` `healthRoutes` | REST endpoints for auth/OAuth/MFA, profile & sessions, admin RBAC, AI tools, workspace CRUD, health |
| `services/` | `sessionService` `securityService` `oauthService` `mailerService` | Cookie sessions, scrypt hashing, TOTP (RFC 6238) + backup codes, OAuth state/nonce, transactional email |

### AI engine pipeline (`ai-engine/`)

```mermaid
flowchart LR
    DOC["Tender PDF / text<br/>(local_uploads)"] --> EXT["tenderExtractor<br/>clauses · EMD · deadlines · eligibility"]
    DOC --> QA["documentQa<br/>chunk → retrieve → cite"]
    Q["User question"] --> QA
    EXT --> ORCH["aiOrchestrator"]
    QA --> ORCH
    MKT["marketAnalyzer<br/>comparables · ratios · flows"] --> ORCH
    ORCH --> LLM{"LLM available?"}
    LLM -->|"yes"| OLL["Ollama llama3.2:3b"]
    LLM -->|"no"| FB["Rule-based fallback<br/>(extractive · cited · ₹0)"]
    OLL --> OUT["JSON: answer + citations + risk flags"]
    FB --> OUT
```

**Zero-cost guarantee:** paid cloud AI stays disabled unless *both* `AI_PROVIDER="gemini"` and `ALLOW_PAID_CLOUD_AI="true"` are set. Everything else runs on local SQLite, local disk, and local Ollama (or the deterministic fallback).

---

## 🔐 Security model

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

## 🚀 Quick start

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

## ⚙️ Configuration (`.env`)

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

## 📚 Documentation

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

## 🗺️ Roadmap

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
