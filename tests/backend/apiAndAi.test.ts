import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { localExtractTender } from '../../ai-engine/document-processing/tenderExtractor.ts';
import { localAnswerTenderQuestion } from '../../ai-engine/rag/documentQa.ts';
import { localTraderAnalysis } from '../../ai-engine/services/marketAnalyzer.ts';
import { getAllowedCorsOrigins, isAllowedRequestOrigin } from '../../backend/src/config/cors.ts';
import {
  generateBase32Secret,
  hashPassword,
  safeResolveInside,
  validateAndScanDocument,
  validateAvatarImage,
  verifyPassword,
  verifyTotpCode,
} from '../../backend/src/services/securityService.ts';
import { fallbackExtractTender, fallbackAnswerTenderQuestion } from '../../src/services/aiFallbackService.ts';

test('AI tender extractor extracts cited fields and leaves missing fields null', () => {
  const sample = [
    'Page 1',
    'Tender ID: NHAI-2026-881',
    'Authority: National Highways Authority of India',
    'Title: Supply of 500 MT structural steel beams',
    'Closing Date: 2026-06-15 17:00 IST',
    'EMD: ₹25,00,000',
    'Clause 3.1: Minimum average annual turnover of ₹15 Crore in last 3 years.',
    '500 MT structural steel beams conforming to IS 2062',
  ].join('\n');

  const extracted = localExtractTender(sample);
  assert.equal(extracted.tender_external_id, 'NHAI-2026-881');
  assert.equal(extracted.authority, 'National Highways Authority of India');
  assert.equal(extracted.closing_at, '2026-06-15 17:00 IST');
  assert.equal(extracted.tender_fee, null);
  assert.ok(extracted.clauses.length >= 1);
  assert.ok(extracted.items.length >= 1);
  assert.ok(extracted.unresolved_fields.includes('tender_fee'));
});

test('AI grounded tender Q&A cites matches and returns "Not found" when absent', () => {
  const doc = 'Page 2\nClause 4.2: EMD required is ₹12,50,000 via Bank Guarantee.';
  const hit = localAnswerTenderQuestion('What is the EMD required?', doc);
  assert.equal(hit.found_in_document, true);
  assert.ok(hit.citations.length >= 1);
  assert.ok(hit.citations[0].location.includes('Page 2'));

  const miss = localAnswerTenderQuestion('What is the penalty for nuclear delay?', doc);
  assert.equal(miss.found_in_document, false);
  assert.equal(miss.answer, 'Not found in this document.');
});

test('Client-side static demo fallback mirrors extraction and Q&A contracts without paid APIs', () => {
  const doc = 'Page 1\nTender ID: DMRC-2026-09\nAuthority: Delhi Metro Rail Corp\nClause 2.1: ISO 9001 required.';
  const extracted = fallbackExtractTender(doc);
  assert.equal(extracted.data.tender_external_id, 'DMRC-2026-09');
  assert.match(extracted.data.summary, /Demo Mode/i);

  const qa = fallbackAnswerTenderQuestion('Is ISO 9001 required?', doc);
  assert.equal(qa.data.found_in_document, true);
});

test('Local market analyzer preserves verification status and disclaimer', () => {
  const result = localTraderAnalysis(
    'Analyze trend and flows',
    {
      instrument: {
        symbol: 'RELIANCE',
        name: 'Reliance Industries',
        ltp: 2950,
        changePct: 1.4,
        verification: 'Delayed',
        feedType: 'Sample EOD',
        lastUpdated: '2026-04-01',
      },
      technicals_1d_calculated: { rsi14: 58.2, ema20: 2910, ema50: 2840, support1: 2875, resistance1: 3010 },
      financials: { pe: 26.4, roePct: 14.8, debtToEquity: 0.42 },
      institutional_flow_latest: { fiiNetCr: 420 },
    },
    null
  );
  assert.ok(result.bullish_factors.length >= 1);
  assert.match(result.disclaimer, /NOT personalised buy\/sell\/hold advice/i);
});

test('Security service enforces scrypt hashing, TOTP generation, path confinement, and malware/magic-byte validation', async () => {
  const hash = await hashPassword('StrongPass2026!');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(await verifyPassword('StrongPass2026!', hash), true);
  assert.equal(await verifyPassword('WrongPass2026!', hash), false);

  const secret = generateBase32Secret(20);
  assert.ok(secret.length >= 16);
  assert.equal(verifyTotpCode(secret, 'not-6-digits'), false);

  const safePath = safeResolveInside('./local_uploads/documents', '../../etc/passwd');
  assert.equal(path.basename(safePath), 'passwd');
  assert.ok(safePath.startsWith(path.resolve('./local_uploads/documents')));

  const eicar = Buffer.from('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*');
  assert.equal(validateAndScanDocument('notice.txt', eicar).allowed, false);

  const fakePdf = Buffer.from('not a pdf header');
  assert.equal(validateAndScanDocument('fake.pdf', fakePdf).allowed, false);

  const cleanPdf = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj');
  const pdfResult = validateAndScanDocument('tender.pdf', cleanPdf);
  assert.equal(pdfResult.allowed, true);
  assert.equal(pdfResult.scanStatus, 'clean');

  const invalidSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  assert.equal(validateAvatarImage(invalidSvg).ok, false);
});

test('CORS and CSRF origin allowlist reject unauthorized origins cleanly', () => {
  const prevCors = process.env.CORS_ORIGIN;
  process.env.CORS_ORIGIN = 'https://app.example.com, http://localhost:5173';
  const origins = getAllowedCorsOrigins();
  assert.deepEqual(origins, ['https://app.example.com', 'http://localhost:5173']);

  assert.equal(isAllowedRequestOrigin('https://app.example.com', 'api.example.com', undefined, 'NEXUS-AI'), true);
  assert.equal(isAllowedRequestOrigin('https://evil-attacker.example', 'api.example.com', undefined, 'NEXUS-AI'), false);

  if (prevCors === undefined) delete process.env.CORS_ORIGIN;
  else process.env.CORS_ORIGIN = prevCors;
});
