# NEXUS AI — Zero-Cost Infrastructure Audit & Migration Guide (₹0 Budget)

This document records the full audit and migration of **NEXUS AI** to a **₹0 local-first infrastructure**. No paid cloud instances were created, and all paid/external cloud AI calls are **hard-disabled by default** (`ALLOW_PAID_CLOUD_AI="false"`).

---

## 1. Complete Audit Report

| # | Existing Service / Artifact | Why It May Cost Money | Current Usage Before Migration | Free Replacement Implemented | Migration Procedure | Limitations of Free Replacement |
|---|---|---|---|---|---|---|
| 1 | **Google Cloud SQL (PostgreSQL)** | Continuous instance compute, storage, backups, and network egress bill monthly once outside free trial/credits. | Orphaned Drizzle/Cloud SQL files: `src/db/drizzle.config.ts`, `src/db/index.ts`, `src/db/repository.ts`, `src/db/schema.ts` referencing `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`. | **Local PostgreSQL 16 (Docker / native)** with optional **Supabase Free** deployment compatibility. | Deleted all 4 Cloud SQL files; preserved every table, column, FK, constraint, and index in portable SQL at **`database/schema.sql`** plus **`docker-compose.yml`**. | Local PostgreSQL runs only while your machine is on. Supabase Free pauses inactive projects after 7 days and has a ~500 MB DB cap. |
| 2 | **Firebase Auth / Admin SDK** | Blaze plan / SMS / phone auth / high MAU / Cloud Storage overages can bill. | Orphaned files: `src/lib/firebase.ts`, `src/lib/firebase-admin.ts`, `src/middleware/auth.ts`, `firebase-applet-config.json`. | **Local workspace role switcher** (zero account cost) + schema ready for **Supabase Auth Free** UIDs (`users.uid`). | Deleted all 4 Firebase files including `firebase-applet-config.json`. | Multi-user cloud login requires configuring Supabase Auth Free (50k MAU free tier subject to vendor terms; verify current limits before launch). |
| 3 | **Gemini API (`@google/genai`)** | External cloud LLM API usage incurs per-token billing above free-tier rate limits or on paid keys/models. | `server.ts` imported `@google/genai` and called `ai.interactions.create` on all 5 AI endpoints. | **Local Ollama** (`OLLAMA_BASE_URL`, default `llama3.2:3b`) + **deterministic local fallback engine** (extractive regex tender parser, keyword/clause retrieval Q&A, rule-based eligibility summary, snapshot-based trader analyzer, factual news summary). | Removed `@google/genai` import from `server.ts`; added hard billing lock (`ALLOW_PAID_CLOUD_AI="false"`); implemented native `fetch` Ollama client and offline deterministic fallbacks. | Deterministic fallback uses pattern/keyword matching instead of generative prose. Local Ollama quality and speed depend on your PC/laptop RAM & GPU (min 8 GB RAM recommended for 3B models). |
| 4 | **Cloud PDF / OCR Processing** | Cloud Vision / Document AI / LLM multimodal PDF parsing charges per page. | Binary PDF base64 sent directly to cloud Gemini endpoint. | Local **TXT/MD** processing built in + clear prompt to extract PDFs locally using **PyMuPDF (`fitz`)** / **Tesseract OCR**. | Updated `/api/v1/documents/analyze` and `/api/v1/assistant/query` to reject cloud binary OCR calls cleanly (HTTP 422) with local tool guidance instead of calling a paid API. | Scanned PDFs require running local Python/Tesseract before uploading text. |
| 5 | **Live NSE/BSE Market Feeds** | Real-time Indian exchange redistribution requires costly commercial licensing from NSE/BSE or authorized vendors. | Illustrative EOD/delayed sample reference values (already labeled). | **Local Historical CSV OHLCV Importer** on **Technical Charts** (`Date,Open,High,Low,Close,Volume`) + 100% browser-side indicator math (RSI, MACD, EMA 9/20/50/200, SMA, VWAP, Bollinger Bands, S/R, Volume Profile). | Added CSV parser, upload button, and downloadable CSV template directly in `src/pages/trader/TraderChartsPage.tsx` and `src/components/trader/CandlestickChartView.tsx`. | No live streaming NSE/BSE tick quotes (cannot be provided legally for ₹0). Traders import legally permitted historical CSV files manually. |
| 6 | **Email / SMS / WhatsApp Alerts** | Third-party providers (SendGrid, Twilio, WhatsApp Business API) charge per message. | In-app notifications & `localStorage` alert rules only. | **In-app alerts drawer** (`AlertRules` / `AlertEvents`) + Mailpit/MailHog for local email testing during dev. | No paid email/SMS SDKs installed or configured. | No outbound SMS/WhatsApp delivery without paid provider approval. |
| 7 | **Vector Database (Pinecone / Managed)** | Managed vector hosting bills monthly beyond tiny starter limits. | Not installed. | PostgreSQL built-in **`tsvector` GIN full-text search** (active in `database/schema.sql`) + commented **`pgvector`** column ready for future local RAG. | Included in `database/schema.sql`. | Semantic embeddings require enabling `pgvector` locally and running a local embedding model (e.g., Ollama `nomic-embed-text`). |
| 8 | **File Storage (Cloud Storage / S3)** | Storage + egress + operations bill after free limits. | In-browser / memory upload only. | Local filesystem (`./local_uploads` configured in `.env.example`) or optional Supabase Storage Free. | No GCS/S3 SDKs installed. | Supabase Free storage cap is ~1 GB; local disk requires your own backups. |
| 9 | **Hosting / Cloud Run** | Managed cloud containers can bill for CPU/memory/egress above free tier. | Running inside AI Studio preview container only. | Local dev (`npm run dev`), or static frontend on **Cloudflare Pages / Vercel Hobby** (verify non-commercial terms!). | Added `docker-compose.yml` for local ₹0 stack. | Free frontend tiers have bandwidth/build-minute caps and commercial-use terms (Cloudflare Pages allows more commercial flexibility than Vercel Hobby — check current vendor pricing pages before public launch). |
| 10 | **Monitoring / Error Tracking** | Commercial SaaS APM (Datadog, Sentry Team, etc.) charges by events/seats. | Console logs + `/api/v1/health` + `/api/v1/infra/status`. | Self-hosted console/JSON health checks (or future self-hosted Grafana/Prometheus/GlitchTip if needed). | Added read-only `/api/v1/infra/status` diagnostic endpoint. | No automatic cloud pager/alerting included. |

> **Note on `@google/genai` in `package.json`**: We left `package.json` free of any new installs and removed ALL imports of `@google/genai` from `server.ts`. No Google Cloud or Gemini API call can execute anywhere in the codebase.

---

## 2. Billing & Security Safeguards Active

- **Hard Billing Lock**: `ALLOW_PAID_CLOUD_AI="false"` by default in `server.ts` and `.env.example`.
- **Zero Cloud DB**: No Cloud SQL instance created; all orphaned Cloud SQL and Firebase config files deleted.
- **No Committed Secrets**: `.env.example` contains placeholders only; never commit `.env`.
- **No Fake Live Market Data**: Sample EOD reference values are labeled explicitly; uploaded CSVs are labeled `Verified · User CSV`; live exchange feeds stay disabled with an honest notice.
- **Government Portal Compliance**: Official portal links open external government websites (CPPP, GeM, PAIMANA, NIC GePNIC, etc.). No CAPTCHA bypass, scraping, or unauthorized login automation exists.

---

## 3. How to Run NEXUS AI for ₹0 Locally

### A. Frontend + Zero-Cost Local API (no Docker required)
```bash
cp .env.example .env
npm install
npm run dev
# Open http://localhost:3000
```
Works immediately with zero external accounts using browser `localStorage` and deterministic local AI fallback.

### B. Local PostgreSQL 16 (Optional, ₹0)
```bash
docker compose up -d postgres
```
This automatically applies `database/schema.sql` with all tables, foreign keys, `CHECK` constraints, and full-text search indexes (`tsvector` + `GIN`).

### C. Local Ollama LLM (Optional, ₹0)
```bash
docker compose --profile ai up -d
docker exec -it nexus-ollama ollama pull llama3.2:3b
```
(Or install Ollama natively on Windows/macOS/Linux from `ollama.com` and run `ollama pull llama3.2:3b`.)
Once Ollama responds at `http://127.0.0.1:11434`, `server.ts` automatically routes Tender Extraction, Document Q&A, Eligibility Reviews, Trading Assistant, and News Summaries to your local model — with **₹0 API cost**. If Ollama is stopped, it falls back cleanly to the deterministic local engine.

### D. Local PDF Text Extraction (PyMuPDF / Tesseract OCR)
For scanned or binary tender PDFs before uploading text to **Document Assistant**:
```bash
pip install pymupdf pytesseract pillow
python -c "import fitz; doc=fitz.open('tender.pdf'); open('tender.txt','w',encoding='utf-8').write('\n'.join(f'Page {i+1}\n'+p.get_text() for i,p in enumerate(doc)))"
```
Then upload `tender.txt` in the Document Assistant page.

---

## 4. Remaining Honest Limitations

1. **No free real-time NSE/BSE API**: Commercial licensing is legally required for live exchange ticks. Use the built-in **CSV Import** for permitted historical datasets.
2. **No automatic outbound SMS/WhatsApp**: External messaging gateways incur per-message costs; alerts remain in-app.
3. **Browser vs. Local PostgreSQL wiring**: In this cloud preview environment, the live UI persists workspace/portfolio state in browser `localStorage` because no cloud database is provisioned (keeping your bill strictly ₹0). The complete PostgreSQL schema is ready at `database/schema.sql` when running locally or on Supabase Free.
4. **Services that could still incur charges if you manually enable them**: Google Cloud SQL, Firebase Blaze plan, Gemini API paid keys, OpenAI API, paid NSE/BSE vendors, Vercel Pro, Supabase Pro, Twilio/WhatsApp Business, or S3 overages — all remain **disabled/removed** here.
