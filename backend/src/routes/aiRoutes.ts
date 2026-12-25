import type express from 'express';
import { requireAuth, requireCsrfOrigin } from '../middleware/authMiddleware.ts';
import {
  analyzeMarketQuestion,
  analyzeTenderDocument,
  answerTenderQuestion,
  generateEligibilityReview,
  summarizeCorporateNews,
} from '../../../ai-engine/services/aiOrchestrator.ts';

export function mountAiRoutes(app: express.Express) {
  app.post('/api/v1/documents/analyze', requireCsrfOrigin, requireAuth, async (req, res) => {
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
      const { extracted, providerMeta } = await analyzeTenderDocument(safeText);

      res.json({
        data: extracted,
        source_metadata: {
          fileName: fileName || 'text_excerpt',
          as_of: new Date().toISOString(),
          untrusted_input_guard: true,
          ...providerMeta,
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Local extraction error.' });
    }
  });

  app.post('/api/v1/assistant/query', requireCsrfOrigin, requireAuth, async (req, res) => {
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
      const { answerData, providerMeta } = await answerTenderQuestion(question.trim(), safeText);

      res.json({
        data: answerData,
        as_of: new Date().toISOString(),
        ...providerMeta,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Local Q&A error.' });
    }
  });

  app.post('/api/v1/eligibility/review', requireCsrfOrigin, requireAuth, async (req, res) => {
    try {
      const { tenderTitle, authority, profile, clauseResults } = req.body ?? {};
      if (!tenderTitle || !profile || !Array.isArray(clauseResults)) {
        res.status(400).json({ error: 'Missing tender or business profile details.' });
        return;
      }

      const { summary, providerMeta } = await generateEligibilityReview({
        tenderTitle,
        authority,
        profile,
        clauseResults,
      });

      res.json({
        summary,
        as_of: new Date().toISOString(),
        ...providerMeta,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Eligibility summary error.' });
    }
  });

  app.post('/api/v1/trader/ask', requireCsrfOrigin, requireAuth, async (req, res) => {
    try {
      const { question, primaryContext, compareContext } = req.body ?? {};
      if (!question?.trim() || !primaryContext) {
        res.status(400).json({ error: 'Provide a research question and market context.' });
        return;
      }

      const { answerData, providerMeta } = await analyzeMarketQuestion(
        question,
        primaryContext,
        compareContext || null
      );

      res.json({
        data: answerData,
        as_of: new Date().toISOString(),
        ...providerMeta,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Local trader analysis error.' });
    }
  });

  app.post('/api/v1/trader/news-summary', requireCsrfOrigin, requireAuth, async (req, res) => {
    try {
      const { headline, companyName, category, summary, source, timestamp, verification } = req.body ?? {};
      if (!headline || !companyName) {
        res.status(400).json({ error: 'Missing announcement headline or company name.' });
        return;
      }

      const { analysis, providerMeta } = await summarizeCorporateNews({
        headline,
        companyName,
        category,
        summary,
        source,
        timestamp,
        verification,
      });

      res.json({
        analysis,
        as_of: new Date().toISOString(),
        ...providerMeta,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Local summary error.' });
    }
  });
}
