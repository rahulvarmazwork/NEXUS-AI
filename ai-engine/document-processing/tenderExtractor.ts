function matchField(text: string, regex: RegExp): string | null {
  const m = text.match(regex);
  return m?.[1]?.trim() || null;
}

export function splitIntoCitedChunks(text: string): Array<{ location: string; line: string }> {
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

export function localExtractTender(documentText: string) {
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
