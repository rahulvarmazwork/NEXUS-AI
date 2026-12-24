import React, { useMemo, useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import {
  computeMarketIntelScore,
  FII_DII_DAILY,
  generateCandles,
  MARKET_ANNOUNCEMENTS,
  TRADER_INSTRUMENTS,
} from '../../data/traderData';
import { calcEma, calcRsi, calcSupportResistance } from '../../utils/technicals';
import { DataNoticeBar, PageHeader, VerificationTag } from '../../components/ui/Primitives';
import { ProcessingBar, TypingIndicator } from '../../components/ui/MotionPrimitives';

interface AssistantAnswer {
  summary: string;
  key_evidence: Array<{
    metric: string;
    value: string;
    source: string;
    verification: string;
    timestamp: string;
  }>;
  bullish_factors: string[];
  bearish_factors: string[];
  neutral_factors: string[];
  risks: string[];
  disclaimer: string;
}

export function AiTradingAssistantPage({ initialSymbol }: { initialSymbol?: string }) {
  const [primarySymbol, setPrimarySymbol] = useState(
    initialSymbol && TRADER_INSTRUMENTS.some((i) => i.symbol === initialSymbol)
      ? initialSymbol
      : 'RELIANCE'
  );
  const [compareSymbol, setCompareSymbol] = useState<string>('None');
  const [question, setQuestion] = useState(
    `Analyse ${initialSymbol || 'RELIANCE'} using financials, technical indicators, FII/DII activity and recent announcements.`
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<AssistantAnswer | null>(null);
  const [answeredLabel, setAnsweredLabel] = useState<string | null>(null);

  const buildContext = (symbol: string) => {
    const inst = TRADER_INSTRUMENTS.find((i) => i.symbol === symbol);
    if (!inst) return null;
    const candles = generateCandles(inst, '1D', 60);
    const closes = candles.map((c) => c.close);
    const rsi = calcRsi(closes, 14);
    const ema20 = calcEma(closes, 20);
    const ema50 = calcEma(closes, 50);
    const sr = calcSupportResistance(candles);
    const score = computeMarketIntelScore(inst);
    return {
      instrument: {
        symbol: inst.symbol,
        name: inst.name,
        ltp: inst.ltp,
        changePct: inst.changePct,
        high52W: inst.high52W,
        low52W: inst.low52W,
        volumeRatioVsAvg: inst.volumeRatioVsAvg,
        verification: inst.verification,
        feedType: inst.feedType,
        lastUpdated: inst.lastUpdated,
        sourceName: inst.sourceName,
      },
      technicals_1d_calculated: {
        rsi14: rsi[rsi.length - 1],
        ema20: ema20[ema20.length - 1],
        ema50: ema50[ema50.length - 1],
        support1: sr.support1,
        resistance1: sr.resistance1,
        verification: 'Estimated',
      },
      financials: {
        reportingPeriod: inst.reportingPeriod,
        source: inst.fundamentalSource,
        pe: inst.peRatio,
        pb: inst.pbRatio,
        roePct: inst.roePct,
        rocePct: inst.rocePct,
        debtToEquity: inst.debtToEquity,
        revenueGrowthPct: inst.revenueGrowthPct,
        profitGrowthPct: inst.profitGrowthPct,
        promoterHoldingPct: inst.promoterHoldingPct,
      },
      institutional_flow_latest: FII_DII_DAILY[0],
      recent_announcements: MARKET_ANNOUNCEMENTS.filter((a) => a.symbol === inst.symbol),
      market_intelligence_score: score,
    };
  };

  const primaryCtx = useMemo(() => buildContext(primarySymbol), [primarySymbol]);
  const compareCtx = useMemo(
    () => (compareSymbol !== 'None' ? buildContext(compareSymbol) : null),
    [compareSymbol]
  );

  const handleSubmit = async (e?: React.FormEvent, preset?: string) => {
    if (e) e.preventDefault();
    const q = (preset ?? question).trim();
    if (!q || !primaryCtx) return;

    setLoading(true);
    setError(null);
    if (preset) setQuestion(preset);

    try {
      const resp = await fetch('/api/v1/trader/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          primaryContext: primaryCtx,
          compareContext: compareCtx,
        }),
      });
      const rawText = await resp.text();
      let json: { data?: AssistantAnswer; error?: string } = {};
      try {
        json = JSON.parse(rawText);
      } catch {
        setError(`Assistant service returned an unexpected response (HTTP ${resp.status}). Please retry.`);
        return;
      }
      if (!resp.ok || !json.data) {
        setError(json.error || `Assistant request failed (HTTP ${resp.status}).`);
      } else {
        setAnswer(json.data);
        setAnsweredLabel(compareSymbol !== 'None' ? `${primarySymbol} vs ${compareSymbol}` : primarySymbol);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection failed.';
      setError(`Unable to reach NEXUS AI Trading Assistant (${msg}). Please retry.`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Trader Intelligence · AI Research Assistant"
        title="NEXUS AI Trading Research Assistant"
        description="Ask questions about any tracked stock or index, compare two companies, or generate bullish, bearish, and neutral evidence-backed scenarios with explicit verification statuses."
      />

      <DataNoticeBar text="Zero-cost mode active: runs local Ollama when available or deterministic rule-based analysis offline (paid cloud APIs disabled). Every output preserves source, timestamp, and verification status. Not investment advice." />

      <div className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label>
            <span className="text-slate-600 font-medium block mb-1">Primary Instrument</span>
            <select
              value={primarySymbol}
              onChange={(e) => {
                setPrimarySymbol(e.target.value);
                setQuestion(`Analyse ${e.target.value} using financials, technical indicators, FII/DII activity and recent announcements.`);
              }}
              className="w-full h-9 px-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg font-medium"
            >
              {TRADER_INSTRUMENTS.map((i) => (
                <option key={i.symbol} value={i.symbol}>{i.symbol} — {i.name}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="text-slate-600 font-medium block mb-1">Optional Comparison Company</span>
            <select
              value={compareSymbol}
              onChange={(e) => setCompareSymbol(e.target.value)}
              className="w-full h-9 px-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg"
            >
              <option value="None">None (single instrument)</option>
              {TRADER_INSTRUMENTS.filter((i) => i.symbol !== primarySymbol).map((i) => (
                <option key={i.symbol} value={i.symbol}>{i.symbol} — {i.name}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            `Why is ${primarySymbol} positioned here based on technicals and volume?`,
            `Generate bullish, bearish, and neutral scenarios for ${primarySymbol} with risks.`,
            compareSymbol !== 'None'
              ? `Compare ${primarySymbol} and ${compareSymbol} on valuation, growth, ROE, and volatility.`
              : `Summarize ${primarySymbol}'s financial health and institutional flow context.`,
          ].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => handleSubmit(undefined, preset)}
              className="px-3 py-1.5 rounded-lg border border-[#E3EAE6] text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {preset}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => handleSubmit(e)} className="flex gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about price drivers, support/resistance, FII/DII flows, financials, or risks..."
            className="flex-1 h-10 px-3 text-sm bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg focus:outline-none focus:bg-white focus:border-[#0F5C45]"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="px-4 h-10 rounded-lg bg-[#0F5C45] text-white text-xs font-semibold hover:bg-[#0B4635] nx-btn inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>Analyze</span>
          </button>
        </form>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C] nx-alert-in">{error}</div>
        )}
      </div>

      {loading && (
        <div className="bg-white border border-[#E3EAE6] rounded-2xl p-8 space-y-4 nx-alert-in">
          <div className="max-w-md mx-auto space-y-3 text-center">
            <TypingIndicator label="Synthesizing technicals, financials, institutional flows, and announcements…" />
            <ProcessingBar />
          </div>
        </div>
      )}

      {answer && !loading && (
        <div className="space-y-5 nx-page-enter">
          <section className="bg-white border border-[#E3EAE6] rounded-2xl p-5 space-y-3 nx-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#14213D]">Evidence-Backed Research Summary</h2>
              {answeredLabel && (
                <span className="text-xs font-mono text-slate-500">{answeredLabel}</span>
              )}
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{answer.summary}</p>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-[#0F5C45]">Bullish Factors</h3>
              <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
                {(answer.bullish_factors || []).map((f, i) => <li key={i}>• {f}</li>)}
              </ul>
            </section>
            <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-[#B91C1C]">Bearish Factors</h3>
              <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
                {(answer.bearish_factors || []).map((f, i) => <li key={i}>• {f}</li>)}
              </ul>
            </section>
            <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-700">Neutral / Watch Factors</h3>
              <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
                {(answer.neutral_factors || []).map((f, i) => <li key={i}>• {f}</li>)}
              </ul>
            </section>
          </div>

          <section className="bg-white border border-[#E3EAE6] rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-[#14213D]">Cited Data Points & Verification Status</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-[#E3EAE6] text-left text-slate-500 font-medium">
                    <th className="py-2.5 px-4">Metric</th>
                    <th className="py-2.5 px-3">Value</th>
                    <th className="py-2.5 px-3">Source</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EAE6]">
                  {(answer.key_evidence || []).map((ev, i) => {
                    const status: 'Verified' | 'Delayed' | 'Estimated' | 'Unverified' =
                      ev.verification === 'Verified' || ev.verification === 'Delayed' || ev.verification === 'Estimated' || ev.verification === 'Unverified'
                        ? ev.verification
                        : 'Estimated';
                    return (
                      <tr key={i}>
                        <td className="py-2.5 px-4 font-medium text-[#14213D]">{ev.metric}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums">{ev.value}</td>
                        <td className="py-2.5 px-3 text-slate-600">{ev.source}</td>
                        <td className="py-2.5 px-3"><VerificationTag status={status} /></td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500">{ev.timestamp}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-2">
            <h3 className="text-sm font-semibold text-[#14213D]">Key Risks Before Entering a Trade</h3>
            <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
              {(answer.risks || []).map((r, i) => <li key={i}>• {r}</li>)}
            </ul>
            <p className="pt-3 border-t border-slate-100 text-[11px] text-slate-500">{answer.disclaimer}</p>
          </section>
        </div>
      )}
    </div>
  );
}
