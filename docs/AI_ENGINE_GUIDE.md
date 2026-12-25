# AI Engine Guide (`ai-engine/`)

All AI analysis in NEXUS AI runs at **₹0 API cost** using local Ollama first and automatic deterministic fallback rules when Ollama is unavailable. Paid cloud AI billing is hard-locked (`ALLOW_PAID_CLOUD_AI=false`).

## Module Responsibilities

- **`ai-engine/llm/ollamaClient.ts`**
  - Pings `${OLLAMA_BASE_URL}/api/tags` with an 800 ms timeout; if reachable, posts structured JSON or narrative prompts to `/api/generate` (`OLLAMA_MODEL`, default `llama3.2:3b`).
  - Reports transparent provenance via `getProviderMeta(usedOllama)` (`provider`, `model`, `zero_cost: true`, `paid_cloud_ai_blocked`).
- **`ai-engine/document-processing/tenderExtractor.ts`**
  - `splitIntoCitedChunks(text)`: Tracks page numbers (`Page N`) and clause references (`Clause X.Y`) per line.
  - `localExtractTender(text)`: Extracts `tender_external_id`, `authority`, `title`, `published_at`, `closing_at`, `bid_opening_at`, `estimated_value`, `emd`, `tender_fee`, `official_url`, key clauses, BOQ quantity lines, `submission_checklist`, and `clarification_questions`. Unmatched fields remain `null` and are listed in `unresolved_fields`.
- **`ai-engine/rag/documentQa.ts`**
  - `localAnswerTenderQuestion(question, text)`: Tokenizes non-stop-word terms, scores cited chunks, and returns verbatim excerpt citations—or strictly `"Not found in this document."` when no match exists.
- **`ai-engine/services/marketAnalyzer.ts`**
  - `localTraderAnalysis(question, primaryContext, compareContext)`: Synthesizes day change, EMA 20/50 crossovers, RSI (14), ROE/D:E fundamentals, FII net flows, and comparison company ratios while preserving `Verified` / `Delayed` / `Estimated` tags and research disclaimers.
- **`ai-engine/services/aiOrchestrator.ts`**
  - Coordinates `analyzeTenderDocument`, `answerTenderQuestion`, `generateEligibilityReview`, `analyzeMarketQuestion`, and `summarizeCorporateNews` for `backend/src/routes/aiRoutes.ts`.
- **`src/services/aiFallbackService.ts`**
  - Mirrors deterministic extraction, Q&A, eligibility review, trader analysis, and news summary logic in the browser for pure static frontend deployments without a Node backend.
