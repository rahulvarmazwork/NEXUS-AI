import React, { useMemo, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import {
  generateCandles,
  MARKET_ANNOUNCEMENTS,
  TRADER_INSTRUMENTS,
  type MarketAnnouncement,
} from '../../data/traderData';
import { calcEma, calcRsi } from '../../utils/technicals';
import { useNexus } from '../../context/NexusContext';
import { formatInr } from '../../utils/formatters';
import {
  DataNoticeBar,
  ExternalPortalLink,
  PageHeader,
  VerificationTag,
} from '../../components/ui/Primitives';

type ScanPreset =
  | 'all'
  | 'gainers'
  | 'losers'
  | 'unusual_vol'
  | 'rsi_high'
  | 'rsi_low'
  | 'near_52h'
  | 'near_52l'
  | 'custom';

export function ScannerAndNewsPage({ initialTab = 'scanner' }: { initialTab?: 'scanner' | 'news' }) {
  const { navigate } = useNexus();
  const [tab, setTab] = useState<'scanner' | 'news'>(initialTab);
  const [preset, setPreset] = useState<ScanPreset>('all');

  // Custom rule state
  const [minChg, setMinChg] = useState<number>(-10);
  const [minVolRatio, setMinVolRatio] = useState<number>(0);
  const [rsiMax, setRsiMax] = useState<number>(100);
  const [rsiMin, setRsiMin] = useState<number>(0);

  // News state
  const [newsCategory, setNewsCategory] = useState('All');
  const [aiSummaries, setAiSummaries] = useState<Record<string, string>>({});
  const [loadingNewsId, setLoadingNewsId] = useState<string | null>(null);
  const [newsError, setNewsError] = useState<string | null>(null);

  const enriched = useMemo(() => {
    return TRADER_INSTRUMENTS.map((inst) => {
      const candles = generateCandles(inst, '1D', 60);
      const closes = candles.map((c) => c.close);
      const rsiArr = calcRsi(closes, 14);
      const ema20Arr = calcEma(closes, 20);
      const ema50Arr = calcEma(closes, 50);
      const rsi = rsiArr[rsiArr.length - 1] ?? 50;
      const ema20 = ema20Arr[ema20Arr.length - 1] ?? inst.ltp;
      const ema50 = ema50Arr[ema50Arr.length - 1] ?? inst.ltp;
      const pctFrom52H = ((inst.ltp - inst.high52W) / inst.high52W) * 100;
      const pctFrom52L = ((inst.ltp - inst.low52W) / inst.low52W) * 100;
      const trendSignal =
        ema20 > ema50 ? 'Bullish (EMA20 > 50)' : 'Bearish (EMA20 < 50)';
      return {
        ...inst,
        rsi,
        ema20,
        ema50,
        pctFrom52H,
        pctFrom52L,
        trendSignal,
      };
    });
  }, []);

  const scanned = useMemo(() => {
    let rows = [...enriched];
    if (preset === 'gainers') rows = rows.filter((r) => r.changePct > 0).sort((a, b) => b.changePct - a.changePct);
    else if (preset === 'losers') rows = rows.filter((r) => r.changePct < 0).sort((a, b) => a.changePct - b.changePct);
    else if (preset === 'unusual_vol') rows = rows.filter((r) => r.volumeRatioVsAvg >= 1.35).sort((a, b) => b.volumeRatioVsAvg - a.volumeRatioVsAvg);
    else if (preset === 'rsi_high') rows = rows.filter((r) => r.rsi >= 60).sort((a, b) => b.rsi - a.rsi);
    else if (preset === 'rsi_low') rows = rows.filter((r) => r.rsi <= 45).sort((a, b) => a.rsi - b.rsi);
    else if (preset === 'near_52h') rows = rows.filter((r) => r.pctFrom52H >= -15).sort((a, b) => b.pctFrom52H - a.pctFrom52H);
    else if (preset === 'near_52l') rows = rows.filter((r) => r.pctFrom52L <= 20).sort((a, b) => a.pctFrom52L - b.pctFrom52L);
    else if (preset === 'custom') {
      rows = rows.filter(
        (r) =>
          r.changePct >= minChg &&
          r.volumeRatioVsAvg >= minVolRatio &&
          r.rsi >= rsiMin &&
          r.rsi <= rsiMax
      );
    }
    return rows;
  }, [enriched, preset, minChg, minVolRatio, rsiMin, rsiMax]);

  const categories = ['All', ...Array.from(new Set(MARKET_ANNOUNCEMENTS.map((a) => a.category)))];
  const filteredNews = MARKET_ANNOUNCEMENTS.filter(
    (a) => newsCategory === 'All' || a.category === newsCategory
  );

  const summarizeAnnouncement = async (item: MarketAnnouncement) => {
    setLoadingNewsId(item.id);
    setNewsError(null);
    try {
      const resp = await fetch('/api/v1/trader/news-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
      const rawText = await resp.text();
      let json: { analysis?: string; error?: string } = {};
      try {
        json = JSON.parse(rawText);
      } catch {
        setNewsError(`Summary service returned an unexpected response (HTTP ${resp.status}). Please retry.`);
        return;
      }
      if (!resp.ok || !json.analysis) {
        setNewsError(json.error || `Could not generate AI summary (HTTP ${resp.status}).`);
      } else {
        setAiSummaries((prev) => ({ ...prev, [item.id]: json.analysis! }));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection failed.';
      setNewsError(`Unable to reach summary service (${msg}).`);
    } finally {
      setLoadingNewsId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Trader Intelligence · Scanner & Announcements"
        title="Market Scanner & Corporate Disclosures"
        description="Screen stocks and indices with breakout, RSI, unusual volume, and custom rules — or review corporate announcements with AI context summaries."
        actions={
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('scanner')}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                tab === 'scanner' ? 'bg-white text-[#14213D] shadow-sm' : 'text-slate-600'
              }`}
            >
              Market Scanner
            </button>
            <button
              type="button"
              onClick={() => setTab('news')}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                tab === 'news' ? 'bg-white text-[#14213D] shadow-sm' : 'text-slate-600'
              }`}
            >
              News & Disclosures ({MARKET_ANNOUNCEMENTS.length})
            </button>
          </div>
        }
      />

      <DataNoticeBar text="AI news summaries explain what happened and why it may matter — headlines never guarantee a price movement. Sample EOD reference values shown." />

      {tab === 'scanner' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {([
              ['all', 'All Symbols'],
              ['gainers', 'Top Gainers'],
              ['losers', 'Top Losers'],
              ['unusual_vol', 'Unusual Volume (≥1.35x)'],
              ['rsi_high', 'RSI Strong (≥60)'],
              ['rsi_low', 'RSI Soft (≤45)'],
              ['near_52h', 'Near 52W High'],
              ['near_52l', 'Near 52W Low'],
              ['custom', 'Custom Rule'],
            ] as Array<[ScanPreset, string]>).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPreset(k)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap ${
                  preset === k
                    ? 'bg-[#14213D] text-white border-[#14213D]'
                    : 'bg-white text-slate-700 border-[#E3EAE6] hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div className="bg-white border border-[#E3EAE6] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <label>
                <span className="text-slate-500 block mb-1">Min Day Change (%)</span>
                <input type="number" step="0.5" value={minChg} onChange={(e) => setMinChg(Number(e.target.value))} className="w-full h-9 px-2.5 font-mono bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
              </label>
              <label>
                <span className="text-slate-500 block mb-1">Min Volume Ratio (x avg)</span>
                <input type="number" step="0.1" value={minVolRatio} onChange={(e) => setMinVolRatio(Number(e.target.value))} className="w-full h-9 px-2.5 font-mono bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
              </label>
              <label>
                <span className="text-slate-500 block mb-1">Min RSI (14)</span>
                <input type="number" value={rsiMin} onChange={(e) => setRsiMin(Number(e.target.value))} className="w-full h-9 px-2.5 font-mono bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
              </label>
              <label>
                <span className="text-slate-500 block mb-1">Max RSI (14)</span>
                <input type="number" value={rsiMax} onChange={(e) => setRsiMax(Number(e.target.value))} className="w-full h-9 px-2.5 font-mono bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
              </label>
            </div>
          )}

          <div className="bg-white border border-[#E3EAE6] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-[#E3EAE6] text-left font-medium text-slate-500">
                    <th className="py-3 px-4">Symbol</th>
                    <th className="py-3 px-3">Sector</th>
                    <th className="py-3 px-3 text-right">LTP (Sample)</th>
                    <th className="py-3 px-3 text-right">Day Chg</th>
                    <th className="py-3 px-3 text-right">Vol Ratio</th>
                    <th className="py-3 px-3 text-right">RSI (14)</th>
                    <th className="py-3 px-3 text-right">vs 52W High</th>
                    <th className="py-3 px-3">MA Crossover</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EAE6]">
                  {scanned.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500">
                        No symbols match this scan rule. Try loosening thresholds.
                      </td>
                    </tr>
                  ) : (
                    scanned.map((r) => (
                      <tr key={r.symbol} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => navigate(`/trader/terminal?symbol=${encodeURIComponent(r.symbol)}`)}
                            className="font-semibold text-[#14213D] hover:text-[#0F5C45] cursor-pointer"
                          >
                            {r.symbol}
                          </button>
                          <div className="text-[11px] text-slate-500">{r.name}</div>
                        </td>
                        <td className="py-3 px-3 text-slate-600">{r.sector}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">{formatInr(r.ltp)}</td>
                        <td className={`py-3 px-3 text-right font-mono tabular-nums font-medium ${r.changePct >= 0 ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>
                          {r.changePct >= 0 ? '+' : ''}{r.changePct}%
                        </td>
                        <td className={`py-3 px-3 text-right font-mono tabular-nums ${r.volumeRatioVsAvg >= 1.35 ? 'font-semibold text-[#0F5C45]' : 'text-slate-600'}`}>
                          {r.volumeRatioVsAvg.toFixed(2)}x
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">{r.rsi.toFixed(1)}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">{r.pctFrom52H.toFixed(1)}%</td>
                        <td className={`py-3 px-3 whitespace-nowrap ${r.ema20 > r.ema50 ? 'text-[#0F5C45]' : 'text-[#B45309]'}`}>
                          {r.trendSignal}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => navigate(`/trader/charts?symbol=${encodeURIComponent(r.symbol)}`)}
                            className="text-[#0F5C45] hover:underline font-medium cursor-pointer"
                          >
                            Chart
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setNewsCategory(cat)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap ${
                  newsCategory === cat
                    ? 'bg-[#14213D] text-white border-[#14213D]'
                    : 'bg-white text-slate-700 border-[#E3EAE6] hover:bg-slate-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {newsError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">{newsError}</div>
          )}

          <div className="space-y-3">
            {filteredNews.map((item) => (
              <article key={item.id} className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex flex-wrap items-center gap-x-2">
                    <span className="font-mono font-semibold text-[#14213D]">{item.symbol}</span>
                    <span>·</span>
                    <span>{item.category}</span>
                    <span>·</span>
                    <span className="font-mono tabular-nums">{item.timestamp}</span>
                  </div>
                  <VerificationTag status={item.verification} />
                </div>
                <h2 className="text-base font-semibold text-[#14213D]">{item.headline}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{item.summary}</p>

                {aiSummaries[item.id] && (
                  <div className="p-3.5 bg-slate-50 border border-[#E3EAE6] rounded-lg text-xs text-slate-700 leading-relaxed">
                    <span className="font-semibold text-[#14213D]">AI Context Summary: </span>
                    {aiSummaries[item.id]}
                  </div>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
                  <ExternalPortalLink href={item.sourceUrl} label={`Source: ${item.source}`} className="text-xs" />
                  <button
                    type="button"
                    disabled={loadingNewsId === item.id}
                    onClick={() => summarizeAnnouncement(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3EAE6] text-xs font-medium text-[#14213D] hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                  >
                    {loadingNewsId === item.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>{aiSummaries[item.id] ? 'Refresh AI Summary' : 'Explain with AI'}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
