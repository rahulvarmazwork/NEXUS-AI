export function localTraderAnalysis(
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
