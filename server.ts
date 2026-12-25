import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { getDb } from './server/db.ts';
import { mountAuthRoutes } from './server/authRoutes.ts';
import { getAllowedCorsOrigins } from './server/oauthHelpers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

// =============================================================================
// ZERO-COST BILLING SAFEGUARDS
// =============================================================================
// Paid/external cloud AI APIs are HARD-DISABLED by default.
// Local Ollama is tried first; if unavailable, honest deterministic local
// extractors/analyzers run at ₹0 with zero external network calls.
const AI_PROVIDER = (process.env.AI_PROVIDER || 'ollama').toLowerCase();
const ALLOW_PAID_CLOUD_AI = process.env.ALLOW_PAID_CLOUD_AI === 'true';
const OLLAMA_BASE_URL = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.2:3b';

function parseJsonResponse(raw: string | undefined): unknown {
  const cleaned = (raw || '').trim();
  if (!cleaned) {
    throw new Error('Empty JSON output.');
  }
  const unfenced = cleaned
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(unfenced);
}

async function checkOllamaReachable(): Promise<boolean> {
  if (AI_PROVIDER !== 'ollama') return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 800);
    const resp = await fetch(`${OLLAMA_BASE_URL}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);
    return resp.ok;
  } catch {
    return false;
  }
}

async function callOllama(params: {
  system: string;
  prompt: string;
  expectJson?: boolean;
}): Promise<string | null> {
  if (AI_PROVIDER !== 'ollama') return null;
  try {
    const reachable = await checkOllamaReachable();
    if (!reachable) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    const resp = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        system: params.system,
        prompt: params.prompt,
        stream: false,
        format: params.expectJson ? 'json' : undefined,
      }),
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const json = (await resp.json()) as { response?: string };
    return json.response?.trim() || null;
  } catch {
    return null;
  }
}

function getProviderMeta(usedOllama: boolean) {
  return {
    provider: usedOllama ? `ollama (${OLLAMA_MODEL})` : 'local-deterministic-fallback',
    model: usedOllama ? OLLAMA_MODEL : 'local-rule-engine-v1',
    zero_cost: true,
    paid_cloud_ai_blocked: !ALLOW_PAID_CLOUD_AI,
    note: usedOllama
      ? 'Generated locally via Ollama (₹0 API cost).'
      : 'Local Ollama server not detected at OLLAMA_BASE_URL — executed deterministic local extraction/analysis at ₹0 (no paid API called).',
  };
}

// =============================================================================
// DETERMINISTIC LOCAL FALLBACK ENGINE (₹0, offline, zero fabricated facts)
// =============================================================================
function matchField(text: string, regex: RegExp): string | null {
  const m = text.match(regex);
  return m?.[1]?.trim() || null;
}

function splitIntoCitedChunks(text: string): Array<{ location: string; line: string }> {
  const lines = text.split(/\r?\n/);
  let currentPage = 'Excerpt';
  let currentClause = '';
  const chunks: Array<{ location: string; line: string }> = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const pageMatch = line.match(/\b(Page\s*\d+)/i);
    if (pageMatch) currentPage = pageMatch[1];

    const clauseMatch = line.match(/\b(Clause\s*[\d.]+(?:\([a-z0-9]+\))?)/i);
    if (clauseMatch) currentClause = clauseMatch[1];

    const loc = currentClause ? `${currentPage}, ${currentClause}` : currentPage;
    chunks.push({ location: loc, line });
  }
  return chunks;
}

function localExtractTender(documentText: string) {
  const tenderId = matchField(documentText, /(?:Tender\s*(?:ID|Ref(?:erence)?|No\.?))\s*[:\-]\s*([^\n,;]+)/i);
  const authority = matchField(documentText, /(?:Issuing\s*)?(?:Authority|Department|Organisation|Organization|Employer)\s*[:\-]\s*([^\n;]+)/i);
  const title = matchField(documentText, /(?:Title|Name of Work|Work|Subject)\s*[:\-]\s*([^\n]+)/i);
  const publishedAt = matchField(documentText, /(?:Published|Issue(?:d)?\s*Date|Date of Publication)\s*[:\-]\s*([^\n,;]+)/i);
  const closingAt = matchField(documentText, /(?:Revised\s*)?(?:Closing\s*Date|Last\s*Date|Bid\s*Submission\s*(?:End|Deadline)|Due\s*Date)\s*[:\-]\s*([^\n,;]+)/i);
  const bidOpeningAt = matchField(documentText, /(?:Bid\s*Opening(?:\s*Date)?|Opening\s*Date)\s*[:\-]\s*([^\n,;]+)/i);
  const estimatedValue = matchField(documentText, /(?:Estimated\s*(?:Cost|Value)|Tender\s*Value|Approx\.?\s*Value)\s*[:\-]\s*((?:₹|Rs\.?|INR)?\s*[\d,.\s]+(?:Cr(?:ore)?|Lakh|Lac)?)/i);
  const emd = matchField(documentText, /(?:EMD|Earnest\s*Money(?:\s*Deposit)?)\s*[:\-]?\s*((?:₹|Rs\.?|INR)\s*[\d,.]+(?:\s*(?:Cr(?:ore)?|Lakh|Lac))?)/i);
  const tenderFee = matchField(documentText, /(?:Tender\s*Fee|Document\s*Fee|Cost of Tender)\s*[:\-]?\s*((?:₹|Rs\.?|INR)\s*[\d,.]+(?:\s*(?:Cr(?:ore)?|Lakh|Lac))?)/i);
  const officialUrl = matchField(documentText, /(https?:\/\/[^\s)>,]+)/i);

  const chunks = splitIntoCitedChunks(documentText);
  const pageRefs = Array.from(new Set(chunks.map((c) => c.location.split(',')[0].trim()).filter(Boolean)));

  const clauses = chunks
    .filter((c) => /clause|turnover|experience|iso|emd|eligibility|warranty|penalty|gst|bis|rdso|security deposit/i.test(c.line))
    .slice(0, 8)
    .map((c, idx) => {
      const cNo = c.line.match(/Clause\s*([\d.]+)/i)?.[1] || String(idx + 1);
      const type = /emd|security|deposit/i.test(c.line)
        ? 'Financial / EMD'
        : /turnover|experience/i.test(c.line)
          ? 'Eligibility'
          : /iso|bis|rdso|certif/i.test(c.line)
            ? 'Certification'
            : /warranty|penalty/i.test(c.line)
              ? 'Commercial'
              : 'General';
      return {
        clause_no: cNo,
        type,
        requirement: c.line.slice(0, 260),
        citation: c.location,
      };
    });

  const items = chunks
    .filter((c) => /\b(MT|km|nos|units?|sets?|lots?|sqm|m3|cum|tonnes?)\b/i.test(c.line) && /\d/.test(c.line))
    .slice(0, 8)
    .map((c) => {
      const qtyMatch = c.line.match(/([\d,]+(?:\.\d+)?)\s*(MT|km|nos|units?|sets?|lots?|sqm|m3|cum|tonnes?)/i);
      return {
        code: null,
        description: c.line.slice(0, 140),
        quantity: qtyMatch ? qtyMatch[1] : null,
        unit: qtyMatch ? qtyMatch[2] : null,
        estimated_rate: null,
        citation: c.location,
      };
    });

  const fieldMap: Array<[string, string | null]> = [
    ['tender_external_id', tenderId],
    ['title', title],
    ['authority', authority],
    ['published_at', publishedAt],
    ['closing_at', closingAt],
    ['bid_opening_at', bidOpeningAt],
    ['estimated_value', estimatedValue],
    ['emd', emd],
    ['tender_fee', tenderFee],
    ['official_url', officialUrl],
  ];
  const unresolvedFields = fieldMap.filter(([, v]) => !v).map(([k]) => k);

  return {
    tender_external_id: tenderId,
    title,
    authority,
    published_at: publishedAt,
    closing_at: closingAt,
    bid_opening_at: bidOpeningAt,
    estimated_value: estimatedValue,
    emd,
    tender_fee: tenderFee,
    official_url: officialUrl,
    summary: `Local deterministic extraction parsed ${clauses.length} clause line(s) and ${items.length} BOQ-like line(s). ${
      unresolvedFields.length
        ? `${unresolvedFields.length} field(s) were not explicitly detected and remain null.`
        : 'All primary header fields were detected.'
    } Run local Ollama (llama3.2:3b) or PyMuPDF/Tesseract OCR for richer semantic parsing.`,
    confidence: Math.max(0.35, Math.min(0.85, Number(((10 - unresolvedFields.length) / 10).toFixed(2)))),
    page_references: pageRefs.length ? pageRefs : ['Excerpt'],
    unresolved_fields: unresolvedFields,
    clauses,
    items,
    submission_checklist: [
      'Verify final closing date, corrigenda, and annexures on the official government portal.',
      emd ? `Prepare EMD instrument (${emd}) per official notice terms.` : 'Confirm EMD requirement directly in the official tender PDF.',
      'Check mandatory certifications, turnover proof, and signed declarations before external portal upload.',
    ],
    clarification_questions: [
      closingAt ? `Confirm whether corrigenda have superseded closing date "${closingAt}".` : 'What is the official bid submission closing date and time?',
      'Are MSME / Startup EMD exemptions applicable to this tender?',
      'What is the defect liability / warranty period and liquidated damages cap?',
    ],
  };
}

function localAnswerTenderQuestion(question: string, documentText: string) {
  const stopWords = new Set(['what', 'is', 'the', 'are', 'for', 'and', 'with', 'that', 'this', 'from', 'does', 'state', 'stated', 'about', 'there', 'have', 'how', 'when', 'where', 'which', 'who', 'can', 'will']);
  const tokens = question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stopWords.has(t));

  const chunks = splitIntoCitedChunks(documentText);
  const scored = chunks
    .map((chunk) => {
      const lower = chunk.line.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (lower.includes(tok)) score += tok.length >= 4 ? 2 : 1;
      }
      return { ...chunk, score };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  if (scored.length === 0) {
    return {
      answer: 'Not found in this document.',
      found_in_document: false,
      citations: [],
      caveat: 'Searched locally using zero-cost keyword/clause matching. Enable local Ollama for semantic Q&A.',
    };
  }

  return {
    answer: scored.map((s) => `${s.line} [${s.location}]`).join(' '),
    found_in_document: true,
    citations: scored.map((s) => ({ location: s.location, quote: s.line.slice(0, 220) })),
    caveat: 'Extracted via zero-cost local retrieval (no paid API called). Always verify against the official portal PDF.',
  };
}

function localTraderAnalysis(
  question: string,
  primaryContext: Record<string, any>,
  compareContext: Record<string, any> | null,
) {
  const inst = primaryContext.instrument || {};
  const tech = primaryContext.technicals_1d_calculated || {};
  const fin = primaryContext.financials || {};
  const flow = primaryContext.institutional_flow_latest || {};
  const score = primaryContext.market_intelligence_score || {};
  const news: any[] = Array.isArray(primaryContext.recent_announcements) ? primaryContext.recent_announcements : [];

  const symbol = inst.symbol || 'Instrument';
  const ver = inst.verification || 'Unverified';
  const feed = inst.feedType || 'Sample';
  const ts = inst.lastUpdated || 'Not provided';
  const src = inst.sourceName || 'Local Snapshot';

  const rsiVal = typeof tech.rsi14 === 'number' ? tech.rsi14 : null;
  const ema20 = typeof tech.ema20 === 'number' ? tech.ema20 : null;
  const ema50 = typeof tech.ema50 === 'number' ? tech.ema50 : null;

  const bullish: string[] = [];
  const bearish: string[] = [];
  const neutral: string[] = [];

  if (typeof inst.changePct === 'number') {
    if (inst.changePct > 0) bullish.push(`Reference day change is +${inst.changePct}% (${ver} · ${feed}).`);
    else if (inst.changePct < 0) bearish.push(`Reference day change is ${inst.changePct}% (${ver} · ${feed}).`);
    else neutral.push(`Reference day change is flat (0.00%).`);
  }

  if (ema20 !== null && ema50 !== null) {
    if (ema20 > ema50) bullish.push(`EMA 20 (₹${ema20.toFixed(1)}) is above EMA 50 (₹${ema50.toFixed(1)}) — constructive calculated trend.`);
    else bearish.push(`EMA 20 (₹${ema20.toFixed(1)}) is below EMA 50 (₹${ema50.toFixed(1)}) — cautious calculated trend.`);
  }

  if (rsiVal !== null) {
    if (rsiVal >= 65) neutral.push(`RSI (14) is ${rsiVal.toFixed(1)} (strong momentum, watch for overbought pullbacks).`);
    else if (rsiVal <= 38) neutral.push(`RSI (14) is ${rsiVal.toFixed(1)} (soft momentum, watch support confirmation).`);
    else neutral.push(`RSI (14) is ${rsiVal.toFixed(1)} (neutral zone between 38 and 65).`);
  }

  if (typeof fin.roePct === 'number' && fin.roePct >= 14) {
    bullish.push(`ROE of ${fin.roePct}% (${fin.reportingPeriod || 'sample period'}) indicates solid return on equity.`);
  }
  if (typeof fin.debtToEquity === 'number' && fin.debtToEquity > 0.8) {
    bearish.push(`Debt-to-Equity of ${fin.debtToEquity} warrants balance-sheet monitoring.`);
  }
  if (typeof flow.fiiNetCr === 'number') {
    if (flow.fiiNetCr >= 0) bullish.push(`Latest FII net cash flow is +₹${flow.fiiNetCr.toLocaleString('en-IN')} Cr (${flow.status || 'Provisional'} sample).`);
    else bearish.push(`Latest FII net cash flow is ₹${flow.fiiNetCr.toLocaleString('en-IN')} Cr (${flow.status || 'Provisional'} sample).`);
  }
  if (news.length > 0) {
    neutral.push(`${news.length} tracked corporate announcement(s) available for ${symbol}: "${news[0].headline}".`);
  }

  if (compareContext?.instrument) {
    const cInst = compareContext.instrument;
    const cFin = compareContext.financials || {};
    neutral.push(
      `Comparison vs ${cInst.symbol}: LTP ₹${cInst.ltp} (${cInst.changePct >= 0 ? '+' : ''}${cInst.changePct}%), P/E ${cFin.pe ?? 'N/A'} vs ${fin.pe ?? 'N/A'}, ROE ${cFin.roePct ?? 'N/A'}% vs ${fin.roePct ?? 'N/A'}%.`
    );
  }

  const keyEvidence = [
    {
      metric: 'Last Traded Price (Ref)',
      value: inst.ltp !== undefined ? `₹${Number(inst.ltp).toLocaleString('en-IN')}` : 'N/A',
      source: src,
      verification: ver,
      timestamp: ts,
    },
    ...(rsiVal !== null
      ? [{ metric: 'RSI (14) — 1D Calculated', value: rsiVal.toFixed(1), source: 'Local Technical Engine', verification: 'Estimated', timestamp: ts }]
      : []),
    ...(tech.support1 !== undefined && tech.resistance1 !== undefined
      ? [{ metric: 'Support / Resistance', value: `₹${Number(tech.support1).toFixed(1)} / ₹${Number(tech.resistance1).toFixed(1)}`, source: 'Local Technical Engine', verification: 'Estimated', timestamp: ts }]
      : []),
    ...(fin.pe !== undefined && fin.pe !== null
      ? [{ metric: 'P/E Ratio', value: `${fin.pe}x`, source: fin.source || 'Sample Filing', verification: 'Delayed', timestamp: fin.reportingPeriod || ts }]
      : []),
    ...(typeof flow.fiiNetCr === 'number'
      ? [{ metric: 'FII Cash Net Flow', value: `₹${flow.fiiNetCr.toLocaleString('en-IN')} Cr`, source: 'NSE Participant Flow (Sample)', verification: 'Delayed', timestamp: flow.label || ts }]
      : []),
  ];

  const categoriesSummary = Array.isArray(score.categories)
    ? score.categories.map((c: any) => `${c.name}: ${c.score}/100 (${c.status})`).join('; ')
    : 'See Market Intelligence Score panel for category breakdown.';

  return {
    summary: `Zero-cost local analysis for ${symbol} (${inst.name || symbol}) responding to: "${question.trim()}". Reference price is ₹${inst.ltp ?? 'N/A'} (${ver} · ${feed}, as of ${ts}). Independent score bands — ${categoriesSummary}. Run local Ollama (ollama pull llama3.2:3b) for conversational synthesis; zero paid cloud APIs were called.`,
    key_evidence: keyEvidence,
    bullish_factors: bullish.length ? bullish : ['No strong bullish signals detected in the supplied snapshot.'],
    bearish_factors: bearish.length ? bearish : ['No major bearish red flags detected in the supplied snapshot.'],
    neutral_factors: neutral.length ? neutral : ['Monitor upcoming filings and verified exchange data before taking a view.'],
    risks: [
      `Data freshness risk: quotes are marked "${ver}" (${feed}), not a licensed live NSE/BSE feed.`,
      'Execution risk: calculated indicators (RSI, EMA, Support/Resistance) are historical estimates, not price guarantees.',
      'Market risk: macroeconomic events, earnings surprises, and institutional outflows can override technical levels.',
    ],
    disclaimer:
      'Generated locally at ₹0 cost using NEXUS AI deterministic rules. Informational research only — NOT personalised buy/sell/hold advice. Verify prices and filings on official NSE/BSE portals.',
  };
}

// =============================================================================
// EXPRESS APP & ROUTES
// =============================================================================
async function startServer() {
  getDb(); // Initialize zero-cost local SQLite auth & workspace database
  const app = express();
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    if (origin && getAllowedCorsOrigins().includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,X-Requested-With');
      res.setHeader('Vary', 'Origin');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });
  app.use(express.json({ limit: '16mb' }));
  app.use(cookieParser());
  mountAuthRoutes(app);

  app.get('/api/v1/health', async (_req, res) => {
    const ollamaReachable = await checkOllamaReachable();
    res.json({
      status: 'ok',
      service: 'nexus-ai-api',
      zeroCostMode: true,
      paidCloudAiAllowed: ALLOW_PAID_CLOUD_AI,
      aiProvider: ollamaReachable ? `ollama (${OLLAMA_MODEL})` : 'local-deterministic-fallback',
      ollamaReachable,
      databaseMode: process.env.PGHOST || process.env.DATABASE_URL ? 'postgresql-configured' : 'local-sqlite-auth-db',
      as_of: new Date().toISOString(),
    });
  });

  app.get('/api/v1/infra/status', async (_req, res) => {
    const ollamaReachable = await checkOllamaReachable();
    res.json({
      zero_cost_enforced: true,
      monthly_budget_target_inr: 0,
      billing_lock_enabled: !ALLOW_PAID_CLOUD_AI,
      cloud_sql_removed: true,
      firebase_removed: true,
      ai: {
        configured_provider: AI_PROVIDER,
        ollama_url: OLLAMA_BASE_URL,
        ollama_model: OLLAMA_MODEL,
        ollama_reachable: ollamaReachable,
        active_mode: ollamaReachable ? 'ollama-local' : 'local-deterministic-fallback',
      },
      database: {
        schema_sql_path: 'database/schema.sql',
        docker_compose_path: 'docker-compose.yml',
        cloud_sql_dependency: false,
      },
    });
  });

  // POST /api/v1/documents/analyze — Local Ollama or deterministic regex/clause extractor
  app.post('/api/v1/documents/analyze', async (req, res) => {
    try {
      const { documentText, pdfBase64, fileName } = req.body ?? {};
      if (!documentText?.trim() && !pdfBase64) {
        res.status(400).json({ error: 'Please upload a TXT/PDF or provide tender document text to analyze.' });
        return;
      }

      if (!documentText?.trim() && pdfBase64) {
        res.status(422).json({
          error:
            'Binary PDF OCR is not run via paid cloud APIs in zero-cost mode. Extract text locally using PyMuPDF/Tesseract or paste the notice text / upload a .txt/.md file.',
        });
        return;
      }

      const safeText = String(documentText).slice(0, 80000);
      let usedOllama = false;
      let extracted: unknown = null;

      const ollamaRaw = await callOllama({
        system:
          'You are the NEXUS AI Tender Document Extraction Agent. Return ONLY valid JSON with keys: tender_external_id, title, authority, published_at, closing_at, bid_opening_at, estimated_value, emd, tender_fee, official_url, summary, confidence, page_references, unresolved_fields, clauses, items, submission_checklist, clarification_questions. Use null for missing fields. Never fabricate deadlines or EMD.',
        prompt: `Extract structured JSON strictly from this untrusted tender text:\n\n${safeText.slice(0, 12000)}`,
        expectJson: true,
      });

      if (ollamaRaw) {
        try {
          extracted = parseJsonResponse(ollamaRaw);
          usedOllama = true;
        } catch {
          extracted = null;
        }
      }

      if (!extracted) {
        extracted = localExtractTender(safeText);
      }

      res.json({
        data: extracted,
        source_metadata: {
          fileName: fileName || 'text_excerpt',
          as_of: new Date().toISOString(),
          untrusted_input_guard: true,
          ...getProviderMeta(usedOllama),
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Local extraction error.' });
    }
  });

  // POST /api/v1/assistant/query — Grounded local retrieval or Ollama Q&A
  app.post('/api/v1/assistant/query', async (req, res) => {
    try {
      const { question, documentText, pdfBase64 } = req.body ?? {};
      if (!question?.trim()) {
        res.status(400).json({ error: 'Please enter a question about the document.' });
        return;
      }
      if (!documentText?.trim() && !pdfBase64) {
        res.status(400).json({ error: 'Please load or upload a tender document first.' });
        return;
      }
      if (!documentText?.trim() && pdfBase64) {
        res.status(422).json({
          error:
            'Binary PDF OCR requires local PyMuPDF/Tesseract in zero-cost mode. Paste extracted text or load a .txt sample document.',
        });
        return;
      }

      const safeText = String(documentText).slice(0, 80000);
      let usedOllama = false;
      let answerData: unknown = null;

      const ollamaRaw = await callOllama({
        system:
          'Answer strictly from the provided tender text with citations. Return ONLY valid JSON with keys: answer (string), found_in_document (boolean), citations (array of {location, quote}), caveat (string). If absent, set answer to "Not found in this document."',
        prompt: `DOCUMENT:\n${safeText.slice(0, 12000)}\n\nQUESTION: ${question.trim()}`,
        expectJson: true,
      });

      if (ollamaRaw) {
        try {
          answerData = parseJsonResponse(ollamaRaw);
          usedOllama = true;
        } catch {
          answerData = null;
        }
      }

      if (!answerData) {
        answerData = localAnswerTenderQuestion(question.trim(), safeText);
      }

      res.json({
        data: answerData,
        as_of: new Date().toISOString(),
        ...getProviderMeta(usedOllama),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Local Q&A error.' });
    }
  });

  // POST /api/v1/eligibility/review — Deterministic readiness plan or local Ollama summary
  app.post('/api/v1/eligibility/review', async (req, res) => {
    try {
      const { tenderTitle, authority, profile, clauseResults } = req.body ?? {};
      if (!tenderTitle || !profile || !Array.isArray(clauseResults)) {
        res.status(400).json({ error: 'Missing tender or business profile details.' });
        return;
      }

      const ollamaRaw = await callOllama({
        system:
          'Summarize clause-by-clause bid readiness gaps objectively in 3-5 sentences. Never promise qualification.',
        prompt: JSON.stringify({ tenderTitle, authority, profile, clauseResults }),
      });

      if (ollamaRaw) {
        res.json({
          summary: ollamaRaw,
          as_of: new Date().toISOString(),
          ...getProviderMeta(true),
        });
        return;
      }

      const matched = clauseResults.filter((r: any) => r.outcome === 'matched');
      const missing = clauseResults.filter((r: any) => r.outcome === 'missing_evidence');
      const notMatched = clauseResults.filter((r: any) => r.outcome === 'not_matched');
      const manual = clauseResults.filter((r: any) => r.outcome === 'manual_review');

      const lines = [
        `Readiness Summary for "${tenderTitle}" (${authority || 'Procuring Authority'}):`,
        `• ${matched.length} clause(s) matched against declared profile.`,
        missing.length
          ? `• Missing evidence (${missing.length}): ${missing.map((m: any) => `Clause ${m.clauseNo} — ${m.title}`).join('; ')}.`
          : '• Missing evidence: none flagged.',
        notMatched.length
          ? `• Not matched (${notMatched.length}): ${notMatched.map((m: any) => `Clause ${m.clauseNo} — ${m.title}`).join('; ')}. Check JV/consortium rules on the official portal.`
          : '• Not matched: none flagged.',
        manual.length
          ? `• Manual verification required (${manual.length}): ${manual.map((m: any) => `Clause ${m.clauseNo}`).join(', ')}.`
          : '• Manual verification: confirm final annexures.',
        'Note: Generated locally at ₹0 cost. Final eligibility is determined solely by the procuring authority.',
      ];

      res.json({
        summary: lines.join('\n'),
        as_of: new Date().toISOString(),
        ...getProviderMeta(false),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Eligibility summary error.' });
    }
  });

  // POST /api/v1/trader/ask — Local Ollama or deterministic snapshot research engine
  app.post('/api/v1/trader/ask', async (req, res) => {
    try {
      const { question, primaryContext, compareContext } = req.body ?? {};
      if (!question?.trim() || !primaryContext) {
        res.status(400).json({ error: 'Provide a research question and market context.' });
        return;
      }

      let usedOllama = false;
      let answerData: unknown = null;

      const ollamaRaw = await callOllama({
        system:
          'You are a zero-cost local Indian market research assistant. Return ONLY valid JSON with keys: summary, key_evidence (array of {metric, value, source, verification, timestamp}), bullish_factors, bearish_factors, neutral_factors, risks, disclaimer. Never give buy/sell advice or turn Delayed/Estimated data into Verified live facts.',
        prompt: `DATA SNAPSHOT:\n${JSON.stringify({ primary: primaryContext, comparison: compareContext || null }).slice(0, 12000)}\n\nQUESTION: ${question.trim()}`,
        expectJson: true,
      });

      if (ollamaRaw) {
        try {
          answerData = parseJsonResponse(ollamaRaw);
          usedOllama = true;
        } catch {
          answerData = null;
        }
      }

      if (!answerData) {
        answerData = localTraderAnalysis(question, primaryContext, compareContext || null);
      }

      res.json({
        data: answerData,
        as_of: new Date().toISOString(),
        ...getProviderMeta(usedOllama),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Local trader analysis error.' });
    }
  });

  // POST /api/v1/trader/news-summary — Local Ollama or factual disclosure summary
  app.post('/api/v1/trader/news-summary', async (req, res) => {
    try {
      const { headline, companyName, category, summary, source, timestamp, verification } = req.body ?? {};
      if (!headline || !companyName) {
        res.status(400).json({ error: 'Missing announcement headline or company name.' });
        return;
      }

      const ollamaRaw = await callOllama({
        system:
          'Explain what this Indian market corporate announcement states and why it may matter to traders in 3 concise sentences. Do not guarantee price direction.',
        prompt: JSON.stringify({ companyName, category, headline, summary, source, timestamp, verification }),
      });

      if (ollamaRaw) {
        res.json({
          analysis: ollamaRaw,
          as_of: new Date().toISOString(),
          ...getProviderMeta(true),
        });
        return;
      }

      res.json({
        analysis: `${companyName} (${category || 'Disclosure'}, ${verification || 'Unverified'} · ${timestamp || 'date pending'}): ${headline}. ${summary || ''} For traders, review margin impact, order-book/cash-flow relevance, and official filing details at ${source || 'the exchange portal'} — a single headline does not guarantee price movement.`,
        as_of: new Date().toISOString(),
        ...getProviderMeta(false),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Local summary error.' });
    }
  });

  // Serve Vite dev middleware in development or static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `NEXUS AI zero-cost server running on http://0.0.0.0:${PORT} (AI_PROVIDER=${AI_PROVIDER}, ALLOW_PAID_CLOUD_AI=${ALLOW_PAID_CLOUD_AI})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start NEXUS AI server:', err);
  process.exit(1);
});
