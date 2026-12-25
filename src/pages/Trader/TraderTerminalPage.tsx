import React, { useMemo, useState } from 'react';
import { ArrowRight, ExternalLink, Sparkles } from 'lucide-react';
import {
  computeMarketIntelScore,
  FII_DII_DAILY,
  MARKET_ANNOUNCEMENTS,
  TRADER_INSTRUMENTS,
} from '../../data/traderData';
import { useNexus } from '../../context/NexusContext';
import { formatCrore, formatInr } from '../../utils/formatters';
import {
  DataNoticeBar,
  ExternalPortalLink,
  PageHeader,
  VerificationTag,
} from '../../components/common/Primitives';
import { CandlestickChartView } from '../../components/charts/CandlestickChartView';

export function TraderTerminalPage({ initialSymbol }: { initialSymbol?: string }) {
  const { navigate } = useNexus();
  const [selectedSymbol, setSelectedSymbol] = useState<string>(
    initialSymbol && TRADER_INSTRUMENTS.some((i) => i.symbol === initialSymbol)
      ? initialSymbol
      : 'RELIANCE'
  );
  const [finPeriodMode, setFinPeriodMode] = useState<'quarterly' | 'yearly'>('quarterly');

  const inst = useMemo(
    () => TRADER_INSTRUMENTS.find((i) => i.symbol === selectedSymbol) || TRADER_INSTRUMENTS[0],
    [selectedSymbol]
  );

  const nifty = TRADER_INSTRUMENTS.find((i) => i.symbol === 'NIFTY 50')!;
  const bankNifty = TRADER_INSTRUMENTS.find((i) => i.symbol === 'BANKNIFTY')!;
  const latestFlow = FII_DII_DAILY[0];
  const scoreCard = useMemo(() => computeMarketIntelScore(inst), [inst]);

  const relatedNews = useMemo(
    () => MARKET_ANNOUNCEMENTS.filter((a) => a.symbol === inst.symbol).slice(0, 3),
    [inst.symbol]
  );

  const rangePct = Math.min(
    100,
    Math.max(0, ((inst.ltp - inst.low52W) / Math.max(inst.high52W - inst.low52W, 1)) * 100)
  );
  const spread = inst.ask - inst.bid;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Trader Intelligence Terminal · Sample EOD / Delayed Reference"
        title="Market Overview & Equity Decision Desk"
        description="Real-data verification comes first: every quote, ratio, flow, and scenario carries its source, data type, timestamp, and verification status."
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate(`/trader/assistant?symbol=${encodeURIComponent(inst.symbol)}`)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F5C45] text-white text-xs font-medium hover:bg-[#0B4635] cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask AI on {inst.symbol}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate(`/trader/risk?entry=${inst.ltp}`)}
              className="px-3.5 py-2 rounded-lg border border-[#E3EAE6] bg-white text-[#14213D] text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              Risk Calculator
            </button>
          </>
        }
      />

      <DataNoticeBar text="Illustrative EOD / delayed reference values for research workflow demonstration. Paid exchange licensing is required for live NSE/BSE feeds." />

      {/* Top Market Overview Strip (NIFTY 50, BANKNIFTY, SENSEX, FII Net, DII Net) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setSelectedSymbol('NIFTY 50')}
          className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${selectedSymbol === 'NIFTY 50' ? 'bg-[#14213D] text-white border-[#14213D]' : 'bg-white border-[#E3EAE6] hover:border-slate-300'}`}
        >
          <div className={`text-[11px] font-medium ${selectedSymbol === 'NIFTY 50' ? 'text-slate-300' : 'text-slate-500'}`}>NIFTY 50</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums">{nifty.ltp.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
          <div className="mt-0.5 flex items-center justify-between text-xs font-mono tabular-nums">
            <span className={nifty.changePct >= 0 ? (selectedSymbol === 'NIFTY 50' ? 'text-teal-300' : 'text-[#0F5C45]') : 'text-[#B91C1C]'}>
              {nifty.changePct >= 0 ? '+' : ''}{nifty.changePct}%
            </span>
            <span className={`text-[10px] ${selectedSymbol === 'NIFTY 50' ? 'text-slate-400' : 'text-slate-400'}`}>EOD Sample</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedSymbol('BANKNIFTY')}
          className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${selectedSymbol === 'BANKNIFTY' ? 'bg-[#14213D] text-white border-[#14213D]' : 'bg-white border-[#E3EAE6] hover:border-slate-300'}`}
        >
          <div className={`text-[11px] font-medium ${selectedSymbol === 'BANKNIFTY' ? 'text-slate-300' : 'text-slate-500'}`}>BANKNIFTY</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums">{bankNifty.ltp.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
          <div className="mt-0.5 flex items-center justify-between text-xs font-mono tabular-nums">
            <span className={bankNifty.changePct >= 0 ? (selectedSymbol === 'BANKNIFTY' ? 'text-teal-300' : 'text-[#0F5C45]') : 'text-[#B91C1C]'}>
              {bankNifty.changePct >= 0 ? '+' : ''}{bankNifty.changePct}%
            </span>
            <span className="text-[10px] text-slate-400">EOD Sample</span>
          </div>
        </button>

        <div className="p-4 rounded-xl border border-[#E3EAE6] bg-white">
          <div className="text-[11px] font-medium text-slate-500">SENSEX (Ref)</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#14213D]">82,104.20</div>
          <div className="mt-0.5 flex items-center justify-between text-xs font-mono tabular-nums">
            <span className="text-[#0F5C45]">+0.42%</span>
            <span className="text-[10px] text-slate-400">Delayed Sample</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/trader/institutional')}
          className="text-left p-4 rounded-xl border border-[#E3EAE6] bg-white hover:border-slate-300 cursor-pointer"
        >
          <div className="text-[11px] font-medium text-slate-500">FII Net Flow ({latestFlow.label})</div>
          <div className={`mt-1 text-lg font-semibold font-mono tabular-nums ${latestFlow.fiiNetCr >= 0 ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>
            {latestFlow.fiiNetCr >= 0 ? '+' : ''}₹{latestFlow.fiiNetCr.toLocaleString('en-IN')} Cr
          </div>
          <div className="mt-0.5 text-[10px] text-[#B45309]">{latestFlow.status} · Sample</div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/trader/institutional')}
          className="text-left p-4 rounded-xl border border-[#E3EAE6] bg-white hover:border-slate-300 cursor-pointer"
        >
          <div className="text-[11px] font-medium text-slate-500">DII Net Flow ({latestFlow.label})</div>
          <div className={`mt-1 text-lg font-semibold font-mono tabular-nums ${latestFlow.diiNetCr >= 0 ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>
            {latestFlow.diiNetCr >= 0 ? '+' : ''}₹{latestFlow.diiNetCr.toLocaleString('en-IN')} Cr
          </div>
          <div className="mt-0.5 text-[10px] text-[#B45309]">{latestFlow.status} · Sample</div>
        </button>
      </div>

      {/* Instrument Selector Strip */}
      <div className="flex flex-wrap items-center gap-2">
        {TRADER_INSTRUMENTS.map((item) => (
          <button
            key={item.symbol}
            type="button"
            onClick={() => setSelectedSymbol(item.symbol)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
              item.symbol === inst.symbol
                ? 'bg-[#0F5C45] text-white border-[#0F5C45]'
                : 'bg-white text-[#14213D] border-[#E3EAE6] hover:bg-slate-50'
            }`}
          >
            {item.symbol}
          </button>
        ))}
      </div>

      {/* MODULE 1: Live Market Intelligence */}
      <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
              <span>{inst.exchange}</span>
              <span>·</span>
              <span>{inst.sector}</span>
              <span>·</span>
              <VerificationTag status={inst.verification} dataType={inst.feedType} />
            </div>
            <h2 className="text-xl font-semibold text-[#14213D] mt-1">
              {inst.name} <span className="font-mono text-sm font-normal text-slate-500">({inst.symbol})</span>
            </h2>
            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-semibold font-mono tabular-nums text-[#14213D]">
                {formatInr(inst.ltp)}
              </span>
              <span className={`text-sm font-mono tabular-nums font-medium ${inst.changeAbs >= 0 ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>
                {inst.changeAbs >= 0 ? '+' : ''}{inst.changeAbs.toFixed(2)} ({inst.changePct >= 0 ? '+' : ''}{inst.changePct}%)
              </span>
            </div>
          </div>

          <div className="text-xs text-slate-500 lg:text-right space-y-1">
            <div>Status: <strong className="text-[#14213D]">{inst.tradingStatus}</strong></div>
            <div className="font-mono tabular-nums">Last updated: {inst.lastUpdated}</div>
            <ExternalPortalLink href={inst.sourceUrl} label={`Source: ${inst.sourceName}`} className="text-xs" />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4 text-xs">
          {[
            ['Open', formatInr(inst.open)],
            ['Day High', formatInr(inst.high)],
            ['Day Low', formatInr(inst.low)],
            ['Prev Close', formatInr(inst.prevClose)],
            ['Volume', `${(inst.volume / 1e6).toFixed(2)}M (${inst.volumeRatioVsAvg}x)`],
            ['Traded Value', formatCrore(inst.tradedValueCr, 1)],
            ['Bid Price', formatInr(inst.bid)],
            ['Ask Price', formatInr(inst.ask)],
            ['Spread', `₹${spread.toFixed(2)} (${((spread / inst.ltp) * 100).toFixed(3)}%)`],
            ['Lower Circuit', formatInr(inst.lowerCircuit)],
            ['Upper Circuit', formatInr(inst.upperCircuit)],
            ['52W High / Low', `${formatInr(inst.high52W)} / ${formatInr(inst.low52W)}`],
          ].map(([label, val]) => (
            <div key={label} className="p-2.5 bg-slate-50/80 border border-slate-100 rounded-lg">
              <div className="text-slate-500">{label}</div>
              <div className="mt-1 font-mono tabular-nums font-medium text-[#14213D]">{val}</div>
            </div>
          ))}
        </div>

        {/* 52-Week Range Bar */}
        <div className="pt-1">
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 mb-1.5">
            <span>52W Low {formatInr(inst.low52W)}</span>
            <span>Current Position: {rangePct.toFixed(0)}% of 52W Range</span>
            <span>52W High {formatInr(inst.high52W)}</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden relative">
            <div className="h-full bg-[#0F5C45] rounded-full" style={{ width: `${rangePct}%` }} />
          </div>
        </div>
      </section>

      {/* Main Split: Compact Chart + NEXUS AI Market Intelligence Score */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <section className="xl:col-span-7 bg-white border border-[#E3EAE6] rounded-xl p-5">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div>
              <h2 className="text-base font-semibold text-[#14213D]">Price Action & Key Levels</h2>
              <p className="text-xs text-slate-500">Toggle indicators or open full workstation for Volume Profile, RSI & MACD</p>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/trader/charts?symbol=${encodeURIComponent(inst.symbol)}`)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F5C45] hover:underline cursor-pointer whitespace-nowrap"
            >
              <span>Full Charts</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <CandlestickChartView instrument={inst} compact />
        </section>

        {/* NEXUS AI Market Intelligence Score (5 Independent Categories) */}
        <section className="xl:col-span-5 bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#14213D]">Market Intelligence Score</h2>
              <VerificationTag status="Estimated" dataType="Model" />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Five independent dimensions as of <span className="font-mono">{scoreCard.asOf}</span>
            </p>
          </div>

          <div className="space-y-3.5">
            {scoreCard.categories.map((cat) => (
              <div key={cat.name} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#14213D]">{cat.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-slate-400">{cat.status}</span>
                    <span className="font-mono tabular-nums font-semibold text-[#14213D]">{cat.score}/100</span>
                  </div>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${cat.score >= 65 ? 'bg-[#0F5C45]' : cat.score >= 48 ? 'bg-[#0F5C45]' : 'bg-[#B45309]'}`}
                    style={{ width: `${cat.score}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-600 leading-snug">{cat.evidence}</p>
                <p className="text-[10px] text-slate-400">Method: {cat.methodology}</p>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 leading-relaxed">
            {scoreCard.compositeNote}
          </div>
        </section>
      </div>

      {/* MODULE 4: Company Financial Intelligence */}
      {inst.kind === 'equity' && (
        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#14213D]">Company Financial Intelligence</h2>
              <p className="text-xs text-slate-500">
                Period: <span className="font-mono">{inst.reportingPeriod}</span> · Source: {inst.fundamentalSource} ·{' '}
                <VerificationTag status="Delayed" dataType="Sample" />
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setFinPeriodMode('quarterly')}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${finPeriodMode === 'quarterly' ? 'bg-white text-[#14213D] shadow-sm' : 'text-slate-600'}`}
              >
                Quarterly
              </button>
              <button
                type="button"
                onClick={() => setFinPeriodMode('yearly')}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${finPeriodMode === 'yearly' ? 'bg-white text-[#14213D] shadow-sm' : 'text-slate-600'}`}
              >
                Yearly
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            {[
              ['P/E Ratio', inst.peRatio !== null ? `${inst.peRatio}x` : '—'],
              ['P/B Ratio', inst.pbRatio !== null ? `${inst.pbRatio}x` : '—'],
              ['ROE', inst.roePct !== null ? `${inst.roePct}%` : '—'],
              ['ROCE', inst.rocePct !== null ? `${inst.rocePct}%` : '—'],
              ['Debt / Equity', inst.debtToEquity !== null ? `${inst.debtToEquity}` : '—'],
              ['EPS (TTM)', inst.epsInr !== null ? formatInr(inst.epsInr) : '—'],
              ['Revenue Growth', inst.revenueGrowthPct !== null ? `${inst.revenueGrowthPct}%` : '—'],
              ['Profit Growth', inst.profitGrowthPct !== null ? `${inst.profitGrowthPct}%` : '—'],
              ['Operating Margin', inst.operatingMarginPct !== null ? `${inst.operatingMarginPct}%` : '—'],
              ['Promoter Holding', inst.promoterHoldingPct !== null ? `${inst.promoterHoldingPct}%` : '—'],
            ].map(([label, val]) => (
              <div key={label} className="p-3 bg-slate-50 border border-slate-100 rounded-lg">
                <div className="text-slate-500">{label}</div>
                <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-[#14213D]">{val}</div>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#E3EAE6] text-left font-medium text-slate-500">
                  <th className="py-2.5 pr-4">Period</th>
                  <th className="py-2.5 px-3 text-right">Revenue (₹ Cr)</th>
                  <th className="py-2.5 px-3 text-right">EBITDA (₹ Cr)</th>
                  <th className="py-2.5 px-3 text-right">Net Profit (₹ Cr)</th>
                  <th className="py-2.5 px-3 text-right">Op. Margin</th>
                  <th className="py-2.5 px-3 text-right">EPS (₹)</th>
                  {finPeriodMode === 'yearly' && <th className="py-2.5 pl-3 text-right">Operating CF (₹ Cr)</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE6] font-mono tabular-nums">
                {(finPeriodMode === 'quarterly' ? inst.quarterlyFinancials : inst.yearlyFinancials).map((row) => (
                  <tr key={row.period} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4 font-sans font-medium text-[#14213D]">{row.period}</td>
                    <td className="py-2.5 px-3 text-right">{row.revenueCr.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-3 text-right">{row.ebitdaCr.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-3 text-right">{row.netProfitCr.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-3 text-right">{row.opMarginPct.toFixed(1)}%</td>
                    <td className="py-2.5 px-3 text-right">{row.eps.toFixed(1)}</td>
                    {finPeriodMode === 'yearly' && 'ocfCr' in row && (
                      <td className="py-2.5 pl-3 text-right">{Number(row.ocfCr).toLocaleString('en-IN')}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Per-Metric Data Verification Table + Related News */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white border border-[#E3EAE6] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[#14213D] mb-1">Real-Data Verification Ledger</h2>
          <p className="text-xs text-slate-500 mb-3">Every displayed metric tracks its source, data type, timestamp, and verification state</p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#E3EAE6] text-left font-medium text-slate-500">
                  <th className="py-2 pr-3">Metric</th>
                  <th className="py-2 px-2">Value</th>
                  <th className="py-2 px-2">Data Type</th>
                  <th className="py-2 px-2">Status</th>
                  <th className="py-2 pl-2 text-right">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE6]">
                <tr>
                  <td className="py-2.5 pr-3 text-[#14213D]">Last Traded Price</td>
                  <td className="py-2.5 px-2 font-mono tabular-nums font-medium">{formatInr(inst.ltp)}</td>
                  <td className="py-2.5 px-2 text-slate-600">{inst.feedType}</td>
                  <td className="py-2.5 px-2"><VerificationTag status={inst.verification} /></td>
                  <td className="py-2.5 pl-2 text-right">
                    <a href={inst.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[#0F5C45] hover:underline inline-flex items-center gap-1">
                      NSE <ExternalLink className="w-3 h-3" />
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-[#14213D]">FII Cash Net Flow</td>
                  <td className="py-2.5 px-2 font-mono tabular-nums font-medium">₹{latestFlow.fiiNetCr.toLocaleString('en-IN')} Cr</td>
                  <td className="py-2.5 px-2 text-slate-600">{latestFlow.status}</td>
                  <td className="py-2.5 px-2"><VerificationTag status="Delayed" /></td>
                  <td className="py-2.5 pl-2 text-right">
                    <a href={latestFlow.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[#0F5C45] hover:underline inline-flex items-center gap-1">
                      NSE Data <ExternalLink className="w-3 h-3" />
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-[#14213D]">Intelligence Score</td>
                  <td className="py-2.5 px-2 font-mono tabular-nums font-medium">5 independent bands</td>
                  <td className="py-2.5 px-2 text-slate-600">Calculated</td>
                  <td className="py-2.5 px-2"><VerificationTag status="Estimated" /></td>
                  <td className="py-2.5 pl-2 text-right text-slate-500">Internal model</td>
                </tr>
                {inst.kind === 'equity' && (
                  <tr>
                    <td className="py-2.5 pr-3 text-[#14213D]">Financial Ratios</td>
                    <td className="py-2.5 px-2 font-mono tabular-nums font-medium">{inst.reportingPeriod}</td>
                    <td className="py-2.5 px-2 text-slate-600">EOD / Sample</td>
                    <td className="py-2.5 px-2"><VerificationTag status="Delayed" /></td>
                    <td className="py-2.5 pl-2 text-right">
                      <a href="https://www.bseindia.com/" target="_blank" rel="noopener noreferrer" className="text-[#0F5C45] hover:underline inline-flex items-center gap-1">
                        BSE <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#14213D]">Latest Announcements</h2>
            <button type="button" onClick={() => navigate('/trader/scanner?tab=news')} className="text-xs font-medium text-[#0F5C45] hover:underline cursor-pointer">
              All news
            </button>
          </div>
          {relatedNews.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No symbol-specific announcements logged for {inst.symbol}. View the Scanner & News hub for broader market events.</p>
          ) : (
            <div className="divide-y divide-[#E3EAE6]">
              {relatedNews.map((n) => (
                <div key={n.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>{n.category}</span>
                    <VerificationTag status={n.verification} />
                  </div>
                  <div className="text-sm font-medium text-[#14213D]">{n.headline}</div>
                  <div className="text-xs text-slate-600">{n.summary}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
