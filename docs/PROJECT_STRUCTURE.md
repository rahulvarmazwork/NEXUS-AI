# Project Structure

```text
NEXUS-AI/
├── index.html                          # SPA HTML entrypoint (title, fonts, root mount)
├── package.json                        # Scripts & dependencies (single Node full-stack package)
├── tsconfig.json                       # TypeScript compiler options
├── vite.config.ts                      # Vite 8 build, Rolldown manualChunks, unbundled asset copy
├── docker-compose.yml                  # Optional local PostgreSQL container (zero cloud cost)
├── .env.example                        # Safe environment variable template
├── server.ts                           # Thin root server entrypoint (delegates to backend/src/)
│
├── shared/
│   └── types/
│       └── auth.ts                     # Role, AuthUser, ConnectedProvider & AuthConfig types
│
├── database/
│   ├── migrations/
│   │   └── 001_sqlite_auth_init.ts     # Idempotent SQLite DDL for auth, sessions, workspaces & docs
│   └── schemas/
│       └── schema.sql                  # Optional PostgreSQL reference schema (projects, tenders, auth)
│
├── ai-engine/
│   ├── llm/
│   │   └── ollamaClient.ts             # Zero-cost local Ollama HTTP client & provider metadata
│   ├── document-processing/
│   │   └── tenderExtractor.ts          # Deterministic regex & clause/BOQ tender parser
│   ├── rag/
│   │   └── documentQa.ts               # Cited keyword/clause document Q&A engine
│   └── services/
│       ├── marketAnalyzer.ts           # Deterministic technical/fundamental/flow market analyzer
│       └── aiOrchestrator.ts           # Coordinates Ollama first with local deterministic fallback
│
├── backend/
│   └── src/
│       ├── app.ts                      # Express app factory, parsers, security headers & route mounting
│       ├── config/
│       │   ├── environment.ts          # Port, paths, token TTLs & lockout constants
│       │   ├── database.ts             # node:sqlite singleton, workspace ensure & audit writer
│       │   └── cors.ts                 # Strict CORS origin allowlist, APP_URL & OAuth redirect URI
│       ├── middleware/
│       │   ├── securityHeaders.ts      # X-Content-Type-Options, Referrer-Policy, CORS headers
│       │   └── authMiddleware.ts       # Cookie session verification, RBAC & CSRF origin checks
│       ├── services/
│       │   ├── securityService.ts      # scrypt hashing, TOTP MFA, rate limiter & upload scanner
│       │   ├── sessionService.ts       # Session lifecycle, login history & suspicious login checks
│       │   ├── oauthService.ts         # OAuth state/nonce store & safe postMessage callback HTML
│       │   └── mailerService.ts        # Optional free SMTP (Nodemailer) or local preview fallback
│       └── routes/
│           ├── authRoutes.ts           # Auth, registration, MFA, Google OAuth & password reset
│           ├── accountRoutes.ts        # Profile, avatar upload, MFA settings, sessions & deletion
│           ├── workspaceRoutes.ts      # Private saved items & scanned user document uploads
│           ├── adminRoutes.ts          # Administrator user roles, deletion approvals & audit logs
│           ├── healthRoutes.ts         # /api/v1/health & /api/v1/infra/status
│           └── aiRoutes.ts             # /api/v1/documents/*, /assistant/*, /eligibility/*, /trader/*
│
├── src/                                # React + TypeScript Frontend SPA
│   ├── main.tsx                        # React 19 mount + global styles import
│   ├── App.tsx                         # Top-level providers, router & cookie consent banner
│   ├── styles/
│   │   └── index.css                   # Tailwind CSS v4 imports & NEXUS design tokens/animations
│   ├── types/
│   │   └── index.ts                    # Frontend domain models (tenders, projects, RFQs, trader)
│   ├── routes/
│   │   └── AppRouter.tsx               # Hash-based SPA router & AuthGate role-protected routes
│   ├── context/
│   │   ├── AuthContext.tsx             # Session state, backend detection & Google OAuth popup flow
│   │   └── NexusContext.tsx            # Application state, navigation & workspace preferences
│   ├── services/
│   │   ├── apiClient.ts                # VITE_API_BASE_URL resolution, HTML fallback & JSON helpers
│   │   ├── aiService.ts                # Typed AI endpoint wrappers with graceful static fallback
│   │   └── aiFallbackService.ts        # Browser-side zero-cost deterministic AI demo fallbacks
│   ├── data/
│   │   ├── mockDatabase.ts             # Sample projects, tenders, suppliers, RFQs & BOQ docs
│   │   ├── traderData.ts               # Sample NSE/BSE market snapshots & candle generator
│   │   └── sourcesRegistry.ts          # Official national & state procurement portal directory
│   ├── utils/
│   │   ├── formatters.ts               # INR/Crore formatting, date helpers & CSV export
│   │   ├── riskCalculator.ts           # Position sizing & R:R calculations
│   │   └── technicals.ts               # RSI, EMA & support/resistance computations
│   ├── components/
│   │   ├── auth/                       # AuthGate & ContinueWithGoogleButton
│   │   ├── charts/                     # CandlestickChartView
│   │   ├── common/                     # Primitives, MotionPrimitives, LiveClock, CookieConsentBanner
│   │   └── layout/                     # AppShell (navigation sidebar, search, notifications)
│   └── pages/
│       ├── Home/                       # LandingPage, PrivacyPolicyPage
│       ├── Dashboard/                  # DashboardPage
│       ├── Authentication/             # AuthPages, AccountPage, WorkspacePage
│       ├── Tenders/                    # Tenders, Projects, Opportunities, Eligibility, DocumentAssistant, Quotations, RfqInbox
│       ├── Companies/                  # Companies, Suppliers, Materials
│       ├── Analytics/                  # ImpactGraphPage, ForecastLabPage
│       ├── Watchlist/                  # WatchlistsPage, AlertsPage
│       ├── Settings/                   # AdminUsersPage, AdminPages (Sources, ReviewQueue, AuditTrail)
│       └── Trader/                     # Terminal, Charts, FiiDii, Fno, ScannerAndNews, Risk, Portfolio, AiAssistant
│
├── tests/
│   └── backend/
│       └── apiAndAi.test.ts            # Unit & security tests for AI engine, crypto, scanner & CORS
└── docs/                               # Architecture & developer guides
```
