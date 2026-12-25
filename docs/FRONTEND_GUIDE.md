# Frontend Guide

The NEXUS AI frontend is a React 19 + TypeScript single-page application bundled with Vite 8 and styled using Tailwind CSS v4.

## Folder Organization (`src/`)

- **`src/App.tsx` & `src/routes/AppRouter.tsx`**: Wraps the app in `AuthProvider` and `NexusProvider`, renders `AppRouter` (hash-based routing `#/...`) and `CookieConsentBanner`. Protected routes (`/account`, `/workspace`, `/admin/*`) use `<AuthGate>`.
- **`src/context/`**:
  - `AuthContext.tsx` manages session polling (`/api/auth/me`), backend reachability detection (`backendAvailable`), Google OAuth popup `postMessage` synchronization, and exports `apiFetch` (always includes `credentials: 'include'` and `X-Requested-With: NEXUS-AI`).
  - `NexusContext.tsx` manages workspace navigation, filters, saved watchlists/projects, RFQ drafts, notifications, and audit log UI events.
- **`src/services/`**:
  - `apiClient.ts` resolves `VITE_API_BASE_URL`, parses responses safely via `readApiJson()` (preventing HTML-as-JSON crashes on static CDNs), and provides `postJsonWithFallback()`.
  - `aiService.ts` exposes domain helpers (`analyzeTenderDocumentApi`, `queryTenderAssistantApi`, `reviewEligibilityApi`, `askTraderAssistantApi`, `summarizeMarketNewsApi`).
  - `aiFallbackService.ts` supplies deterministic browser fallbacks when no Node.js backend is attached.
- **`src/components/`**:
  - `auth/`: `AuthGate.tsx`, `ContinueWithGoogleButton.tsx` (reused across `/login` and `<AuthGate>`).
  - `charts/`: `CandlestickChartView.tsx`.
  - `common/`: `Primitives.tsx`, `MotionPrimitives.tsx` (respects `prefers-reduced-motion`), `LiveClock.tsx`, `CookieConsentBanner.tsx`.
  - `layout/`: `AppShell.tsx` responsive shell for desktop and mobile navigation.
- **`src/pages/`**: Grouped by domain (`Home/`, `Dashboard/`, `Authentication/`, `Tenders/`, `Companies/`, `Analytics/`, `Watchlist/`, `Settings/`, `Trader/`).

## Build Optimization

`vite.config.ts` splits third-party dependencies via Rolldown `manualChunks(id)` into `vendor-react`, `vendor-charts` (Recharts), and `vendor-icons` (Lucide) while preserving unbundled `src/assets/` copies when present.
