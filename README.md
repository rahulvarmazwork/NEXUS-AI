# NEXUS AI — Government Tender & Market Intelligence Platform

NEXUS AI is a full-stack React + TypeScript + Express platform for analyzing Indian government tenders, checking clause-by-clause bidder eligibility, exploring supplier/company relationships, tracking watchlists, and running zero-cost AI document extraction and market research.

## Zero-Cost Architecture

- **Frontend:** React 19, Vite 8 (Rolldown), Tailwind CSS v4, Recharts, Lucide React (built by `npm run build` into `dist/`).
- **Backend:** Express 4 (`server.ts` + `backend/src/`) running built-in Node.js `node:sqlite` (`AUTH_DB_PATH`) and local disk storage (`UPLOAD_STORAGE_DIR`).
- **AI Engine (`ai-engine/`):** Local Ollama (`OLLAMA_BASE_URL`, default `llama3.2:3b`) with automatic deterministic rule-based extraction, cited Q&A, eligibility review, and market analysis fallback at ₹0 API cost. Paid cloud AI SDKs (`@google/genai`, OpenAI, etc.) and billed cloud services (Cloud SQL, Cloud Run, Firebase billing) are removed.
- **Static Demo Mode:** When the SPA is served without the Node.js backend (no `VITE_API_BASE_URL`), AI tools degrade cleanly into browser-side deterministic fallbacks (`src/services/aiFallbackService.ts`) instead of throwing HTML-to-JSON parse errors.

## Quick Start

```bash
npm install
cp .env.example .env
npm run dev
```

The server starts on `http://localhost:3000` with Vite middleware in development or static `dist/` serving in production (`npm run build && NODE_ENV=production npm start`).

## Key Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Starts Express + Vite middleware on port 3000 via `tsx server.ts` |
| `npm run build` | Builds the production SPA bundle into `dist/` |
| `npm start` | Runs `node server.ts` (Node 22+ native TypeScript execution) |
| `npm run lint` | Runs `tsc --noEmit` across frontend, backend, AI engine, shared types, and tests |
| `npm test` | Runs automated tests in `tests/backend/apiAndAi.test.ts` |

## Documentation Index

- [Project Structure](docs/PROJECT_STRUCTURE.md)
- [Frontend Guide](docs/FRONTEND_GUIDE.md)
- [Backend Guide](docs/BACKEND_GUIDE.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Authentication Guide](docs/AUTHENTICATION_GUIDE.md)
- [Database Guide](docs/DATABASE_GUIDE.md)
- [AI Engine Guide](docs/AI_ENGINE_GUIDE.md)
- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
- [Environment Variables](docs/ENVIRONMENT_VARIABLES.md)
