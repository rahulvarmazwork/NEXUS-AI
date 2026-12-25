import { callOllama, getProviderMeta, parseJsonResponse } from '../llm/ollamaClient.ts';
import { localExtractTender } from '../document-processing/tenderExtractor.ts';
import { localAnswerTenderQuestion } from '../rag/documentQa.ts';
import { localTraderAnalysis } from './marketAnalyzer.ts';

export async function analyzeTenderDocument(safeText: string) {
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

  return { extracted, providerMeta: getProviderMeta(usedOllama) };
}

export async function answerTenderQuestion(question: string, safeText: string) {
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

  return { answerData, providerMeta: getProviderMeta(usedOllama) };
}

export async function generateEligibilityReview(params: {
  tenderTitle: string;
  authority?: string;
  profile: unknown;
  clauseResults: Array<{ clauseNo?: string; title?: string; outcome?: string }>;
}) {
  const ollamaRaw = await callOllama({
    system:
      'Summarize clause-by-clause bid readiness gaps objectively in 3-5 sentences. Never promise qualification.',
    prompt: JSON.stringify(params),
  });

  if (ollamaRaw) {
    return { summary: ollamaRaw, providerMeta: getProviderMeta(true) };
  }

  const matched = params.clauseResults.filter((r) => r.outcome === 'matched');
  const missing = params.clauseResults.filter((r) => r.outcome === 'missing_evidence');
  const notMatched = params.clauseResults.filter((r) => r.outcome === 'not_matched');
  const manual = params.clauseResults.filter((r) => r.outcome === 'manual_review');

  const lines = [
    `Readiness Summary for "${params.tenderTitle}" (${params.authority || 'Procuring Authority'}):`,
    `• ${matched.length} clause(s) matched against declared profile.`,
    missing.length
      ? `• Missing evidence (${missing.length}): ${missing.map((m) => `Clause ${m.clauseNo} — ${m.title}`).join('; ')}.`
      : '• Missing evidence: none flagged.',
    notMatched.length
      ? `• Not matched (${notMatched.length}): ${notMatched.map((m) => `Clause ${m.clauseNo} — ${m.title}`).join('; ')}. Check JV/consortium rules on the official portal.`
      : '• Not matched: none flagged.',
    manual.length
      ? `• Manual verification required (${manual.length}): ${manual.map((m) => `Clause ${m.clauseNo}`).join(', ')}.`
      : '• Manual verification: confirm final annexures.',
    'Note: Generated locally at ₹0 cost. Final eligibility is determined solely by the procuring authority.',
  ];

  return { summary: lines.join('\n'), providerMeta: getProviderMeta(false) };
}

export async function analyzeMarketQuestion(
  question: string,
  primaryContext: Record<string, any>,
  compareContext: Record<string, any> | null
) {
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
    answerData = localTraderAnalysis(question, primaryContext, compareContext);
  }

  return { answerData, providerMeta: getProviderMeta(usedOllama) };
}

export async function summarizeCorporateNews(params: {
  headline: string;
  companyName: string;
  category?: string;
  summary?: string;
  source?: string;
  timestamp?: string;
  verification?: string;
}) {
  const ollamaRaw = await callOllama({
    system:
      'Explain what this Indian market corporate announcement states and why it may matter to traders in 3 concise sentences. Do not guarantee price direction.',
    prompt: JSON.stringify(params),
  });

  if (ollamaRaw) {
    return { analysis: ollamaRaw, providerMeta: getProviderMeta(true) };
  }

  return {
    analysis: `${params.companyName} (${params.category || 'Disclosure'}, ${params.verification || 'Unverified'} · ${params.timestamp || 'date pending'}): ${params.headline}. ${params.summary || ''} For traders, review margin impact, order-book/cash-flow relevance, and official filing details at ${params.source || 'the exchange portal'} — a single headline does not guarantee price movement.`,
    providerMeta: getProviderMeta(false),
  };
}
