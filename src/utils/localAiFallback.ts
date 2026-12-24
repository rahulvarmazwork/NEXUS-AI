// Client-side deterministic zero-cost demo fallback used ONLY when deployed
// as a pure static frontend (e.g., Netlify Free) without a Node.js backend.
// Never fabricates missing tender deadlines, EMD amounts, or live market quotes.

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

export function fallbackExtractTender(documentText: string) {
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
    data: {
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
      summary: `[Demo Mode — Static Browser Fallback] Client-side extraction parsed ${clauses.length} clause line(s) and ${items.length} BOQ-like line(s). ${
        unresolvedFields.length
          ? `${unresolvedFields.length} field(s) were not detected and remain null.`
          : 'All primary header fields were detected.'
      } Connect the Node.js backend + Ollama for full server-side parsing.`,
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
    },
  };
}

export function fallbackAnswerTenderQuestion(question: string, documentText: string) {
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
      data: {
        answer: 'Not found in this document.',
        found_in_document: false,
        citations: [],
        caveat: 'Demo Mode (Static Browser Fallback): searched locally using keyword matching.',
      },
    };
  }

  return {
    data: {
      answer: scored.map((s) => `${s.line} [${s.location}]`).join(' '),
      found_in_document: true,
      citations: scored.map((s) => ({ location: s.location, quote: s.line.slice(0, 220) })),
      caveat: 'Demo Mode (Static Browser Fallback — no backend/Ollama connected). Verify against the official portal PDF.',
    },
  };
}

export function fallbackEligibilityReview(
  tenderTitle: string,
  authority: string,
  clauseResults: Array<{ clauseNo: string; title: string; outcome: string }>
) {
  const matched = clauseResults.filter((r) => r.outcome === 'matched');
  const missing = clauseResults.filter((r) => r.outcome === 'missing_evidence');
  const notMatched = clauseResults.filter((r) => r.outcome === 'not_matched');
  const manual = clauseResults.filter((r) => r.outcome === 'manual_review');

  const lines = [
    `[Demo Mode — Static Browser Fallback] Readiness Summary for "${tenderTitle}" (${authority || 'Procuring Authority'}):`,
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
    'Note: Generated locally in browser at ₹0 cost. Final eligibility is determined solely by the procuring authority.',
  ];

  return { summary: lines.join('\n') };
}

export function fallbackTraderAnalysis(
  question: string,
  primaryContext: Record<string, any>,
  compareContext: Record<string, any> | null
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
    else neutral.push('Reference day change is flat (0.00%).');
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
      ? [{ metric: 'RSI (14) — 1D Calculated', value: rsiVal.toFixed(1), source: 'Browser Technical Engine', verification: 'Estimated', timestamp: ts }]
      : []),
    ...(tech.support1 !== undefined && tech.resistance1 !== undefined
      ? [{ metric: 'Support / Resistance', value: `₹${Number(tech.support1).toFixed(1)} / ₹${Number(tech.resistance1).toFixed(1)}`, source: 'Browser Technical Engine', verification: 'Estimated', timestamp: ts }]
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
    data: {
      summary: `[Demo Mode — Static Browser Fallback] Client-side analysis for ${symbol} (${inst.name || symbol}) responding to: "${question.trim()}". Reference price is ₹${inst.ltp ?? 'N/A'} (${ver} · ${feed}, as of ${ts}). Score bands — ${categoriesSummary}. Connect the Node.js backend + Ollama for local LLM synthesis.`,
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
        'Demo Mode (Static Browser Fallback — ₹0, no paid cloud API called). Informational research only — NOT personalised buy/sell/hold advice.',
    },
  };
}

export function fallbackNewsSummary(item: {
  headline: string;
  companyName: string;
  category?: string;
  summary?: string;
  source?: string;
  timestamp?: string;
  verification?: string;
}) {
  return {
    analysis: `[Demo Mode — Static Browser Fallback] ${item.companyName} (${item.category || 'Disclosure'}, ${item.verification || 'Unverified'} · ${item.timestamp || 'date pending'}): ${item.headline}. ${item.summary || ''} Review official filing details at ${item.source || 'the exchange portal'} — a single headline does not guarantee price movement.`,
  };
}
