import { postJsonWithFallback } from './apiClient';
import {
  fallbackAnswerTenderQuestion,
  fallbackEligibilityReview,
  fallbackExtractTender,
  fallbackNewsSummary,
  fallbackTraderAnalysis,
} from './aiFallbackService';

export async function analyzeTenderDocumentApi<T>(params: {
  fileName: string;
  documentText?: string;
  pdfBase64?: string;
  mimeType?: string;
}) {
  return postJsonWithFallback<{ data?: T; error?: string }>(
    '/api/v1/documents/analyze',
    params,
    () => fallbackExtractTender(params.documentText || '') as { data: T }
  );
}

export async function queryTenderAssistantApi(params: {
  question: string;
  fileName: string;
  documentText?: string;
  pdfBase64?: string;
  mimeType?: string;
}) {
  return postJsonWithFallback<{
    data?: {
      answer: string;
      found_in_document: boolean;
      citations?: { location: string; quote: string }[];
      caveat?: string;
    };
    error?: string;
  }>('/api/v1/assistant/query', params, () =>
    fallbackAnswerTenderQuestion(params.question, params.documentText || '')
  );
}

export async function reviewEligibilityApi(params: {
  tenderTitle: string;
  authority: string;
  profile: unknown;
  clauseResults: Array<{ clauseNo: string; title: string; outcome: string }>;
}) {
  return postJsonWithFallback<{ summary?: string; error?: string }>(
    '/api/v1/eligibility/review',
    params,
    () => fallbackEligibilityReview(params.tenderTitle, params.authority, params.clauseResults)
  );
}

export async function askTraderAssistantApi<T>(params: {
  question: string;
  primaryContext: Record<string, any>;
  compareContext: Record<string, any> | null;
}) {
  return postJsonWithFallback<{ data?: T; error?: string }>(
    '/api/v1/trader/ask',
    params,
    () => fallbackTraderAnalysis(params.question, params.primaryContext, params.compareContext) as { data: T }
  );
}

export async function summarizeMarketNewsApi(item: {
  headline: string;
  companyName: string;
  category?: string;
  summary?: string;
  source?: string;
  timestamp?: string;
  verification?: string;
}) {
  return postJsonWithFallback<{ analysis?: string; error?: string }>(
    '/api/v1/trader/news-summary',
    item,
    () => fallbackNewsSummary(item)
  );
}
