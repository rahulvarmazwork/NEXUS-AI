# Deployment Guide

## Recommended: Single-Origin Full-Stack Deployment (Node 22)

The simplest zero-cost setup runs everything from one `server.ts` process — Express serves `/api/*`, `/auth/callback`, and the built SPA from `dist/` on the same origin, so no `VITE_API_BASE_URL` or cross-site CORS is required.

1. Configure `.env` (or platform Secrets) from `.env.example`.
2. Run:
   ```bash
   npm install
   npm run build
   NODE_ENV=production npm start
   ```
3. Optional local Ollama (`ollama pull llama3.2:3b` + `ollama serve`) and optional Docker Postgres (`docker compose up -d`) work out of the box at zero cloud cost.

## Alternative: Static Frontend + Separate Node Backend (₹0)

If you host the built SPA on a static file host or CDN:

- **Pure Static Mode (No Backend URL):**
  - All dashboards, tender explorer, eligibility calculator, technical charts, risk calculator, and AI demo tools work at ₹0 without any billing account.
  - Account sign-in (`Google OAuth`, `SQLite` sessions, document uploads) shows an informative banner explaining that a Node.js backend is required (`AuthContext.backendAvailable = false`), avoiding HTML-as-JSON errors.
- **Connected Full-Stack Mode:**
  - Deploy `server.ts` on a free Node.js host or self-hosted VPS (`npm install && npm run build && NODE_ENV=production npm start`).
  - Set on the **static frontend**: `VITE_API_BASE_URL=https://your-backend-domain`
  - Set on the **backend**:
    - `APP_URL=https://your-backend-domain`
    - `CORS_ORIGIN=https://your-frontend-domain`
    - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` (register `https://your-backend-domain/auth/callback` in Google Cloud Console as an Authorized Redirect URI).
