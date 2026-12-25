import React, { useEffect, useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Plus, Trash2 } from 'lucide-react';
import {
  INITIAL_HOLDINGS,
  INITIAL_TRADE_JOURNAL,
  TRADER_INSTRUMENTS,
  type HoldingRecord,
  type TradeJournalEntry,
} from '../../data/traderData';
import { formatInr } from '../../utils/formatters';
import { DataNoticeBar, KpiMetric, PageHeader } from '../../components/common/Primitives';

const STORE_KEY = 'nexus_trader_portfolio_v1';
const COLORS = ['#14213D', '#0F5C45', '#0F5C45', '#B45309', '#64748B'];

export function PortfolioJournalPage() {
  const [holdings, setHoldings] = useState<HoldingRecord[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw).holdings ?? INITIAL_HOLDINGS;
    } catch { /* ignore */ }
    return INITIAL_HOLDINGS;
  });

  const [trades, setTrades] = useState<TradeJournalEntry[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw).trades ?? INITIAL_TRADE_JOURNAL;
    } catch { /* ignore */ }
    return INITIAL_TRADE_JOURNAL;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify({ holdings, trades }));
    } catch { /* ignore */ }
  }, [holdings, trades]);

  const [hSym, setHSym] = useState('LT');
  const [hQty, setHQty] = useState(10);
  const [hAvg, setHAvg] = useState(3400);

  const [tSym, setTSym] = useState('RELIANCE');
  const [tDir, setTDir] = useState<'Long' | 'Short'>('Long');
  const [tEntry, setTEntry] = useState(1275);
  const [tExit, setTExit] = useState(1295);
  const [tQty, setTQty] = useState(20);
  const [tStrategy, setTStrategy] = useState('EMA 20 Pullback');
  const [tMistake, setTMistake] = useState('None');
  const [tNotes, setTNotes] = useState('');

  const holdingRows = useMemo(() => {
    return holdings.map((h) => {
      const ref = TRADER_INSTRUMENTS.find((i) => i.symbol === h.symbol);
      const ltp = ref?.ltp ?? h.avgPrice;
      const invested = h.qty * h.avgPrice;
      const current = h.qty * ltp;
      const pnl = current - invested;
      const pnlPct = invested > 0 ? (pnl / invested) * 100 : 0;
      return { ...h, ltp, invested, current, pnl, pnlPct };
    });
  }, [holdings]);

  const totalInvested = holdingRows.reduce((a, r) => a + r.invested, 0);
  const totalCurrent = holdingRows.reduce((a, r) => a + r.current, 0);
  const unrealisedPnl = totalCurrent - totalInvested;

  const journalStats = useMemo(() => {
    const pnls = trades.map((t) => {
      const gross = t.direction === 'Long' ? (t.exitPrice - t.entryPrice) * t.qty : (t.entryPrice - t.exitPrice) * t.qty;
      return gross - t.charges;
    });
    const realised = pnls.reduce((a, b) => a + b, 0);
    const wins = pnls.filter((p) => p > 0);
    const losses = pnls.filter((p) => p < 0);
    const winRate = trades.length > 0 ? (wins.length / trades.length) * 100 : 0;
    const avgWin = wins.length > 0 ? wins.reduce((a, b) => a + b, 0) / wins.length : 0;
    const avgLoss = losses.length > 0 ? losses.reduce((a, b) => a + b, 0) / losses.length : 0;
    return { realised, winRate, avgWin, avgLoss, pnls };
  }, [trades]);

  const allocationData = useMemo(() => {
    const map = new Map<string, number>();
    holdingRows.forEach((r) => map.set(r.symbol, (map.get(r.symbol) || 0) + r.current));
    return Array.from(map.entries()).map(([name, value]) => ({ name, value: Math.round(value) }));
  }, [holdingRows]);

  const addHolding = (e: React.FormEvent) => {
    e.preventDefault();
    const ref = TRADER_INSTRUMENTS.find((i) => i.symbol === hSym);
    setHoldings((prev) => [
      { id: `h-${Date.now()}`, symbol: hSym, qty: hQty, avgPrice: hAvg, sector: ref?.sector || 'Equity', addedAt: new Date().toISOString().slice(0, 10) },
      ...prev,
    ]);
  };

  const addTrade = (e: React.FormEvent) => {
    e.preventDefault();
    setTrades((prev) => [
      {
        id: `tj-${Date.now()}`,
        date: new Date().toISOString().slice(0, 10),
        symbol: tSym,
        direction: tDir,
        entryPrice: tEntry,
        exitPrice: tExit,
        qty: tQty,
        charges: 120,
        strategy: tStrategy,
        mistakes: tMistake,
        notes: tNotes,
      },
      ...prev,
    ]);
    setTNotes('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Trader Intelligence · Portfolio & Trade Journal"
        title="Holdings, P&L & Discipline Journal"
        description="Log manual holdings and completed trades to track unrealised/realised P&L, portfolio allocation, win rate, average win/loss, and trading mistakes."
      />

      <DataNoticeBar text="Manual entry stored locally in your browser. Valuation uses sample EOD reference prices; broker sync is not enabled." />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KpiMetric label="Portfolio Value (Sample)" value={formatInr(totalCurrent)} meta={`Invested ${formatInr(totalInvested)}`} />
        <KpiMetric label="Unrealised P&L" value={`${unrealisedPnl >= 0 ? '+' : ''}${formatInr(unrealisedPnl)}`} meta={totalInvested > 0 ? `${((unrealisedPnl / totalInvested) * 100).toFixed(2)}% overall` : '—'} />
        <KpiMetric label="Realised P&L (Journal)" value={`${journalStats.realised >= 0 ? '+' : ''}${formatInr(journalStats.realised)}`} meta={`${trades.length} logged trades`} />
        <KpiMetric label="Win Rate" value={`${journalStats.winRate.toFixed(1)}%`} meta={`Avg win ${formatInr(journalStats.avgWin)} / loss ${formatInr(journalStats.avgLoss)}`} />
      </div>

      {/* Holdings + Allocation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-8 bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#14213D]">Holdings (Manual Entry)</h2>
          <form onSubmit={addHolding} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-xs pb-3 border-b border-slate-100">
            <select value={hSym} onChange={(e) => setHSym(e.target.value)} className="h-9 px-2 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg">
              {TRADER_INSTRUMENTS.filter((i) => i.kind === 'equity').map((i) => <option key={i.symbol} value={i.symbol}>{i.symbol}</option>)}
            </select>
            <input type="number" min={1} value={hQty} onChange={(e) => setHQty(Number(e.target.value) || 1)} placeholder="Qty" className="h-9 px-2.5 font-mono bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
            <input type="number" min={1} step="0.05" value={hAvg} onChange={(e) => setHAvg(Number(e.target.value) || 1)} placeholder="Avg Price" className="h-9 px-2.5 font-mono bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
            <button type="submit" className="h-9 px-3 rounded-lg bg-[#0F5C45] text-white font-medium inline-flex items-center justify-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add Holding
            </button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#E3EAE6] text-left text-slate-500 font-medium">
                  <th className="py-2 pr-3">Symbol</th>
                  <th className="py-2 px-2 text-right">Qty</th>
                  <th className="py-2 px-2 text-right">Avg Buy</th>
                  <th className="py-2 px-2 text-right">LTP (Sample)</th>
                  <th className="py-2 px-2 text-right">Current Value</th>
                  <th className="py-2 px-2 text-right">Unrealised P&L</th>
                  <th className="py-2 pl-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE6] font-mono tabular-nums">
                {holdingRows.map((h) => (
                  <tr key={h.id}>
                    <td className="py-2.5 pr-3 font-sans font-semibold text-[#14213D]">{h.symbol}</td>
                    <td className="py-2.5 px-2 text-right">{h.qty}</td>
                    <td className="py-2.5 px-2 text-right">{formatInr(h.avgPrice)}</td>
                    <td className="py-2.5 px-2 text-right">{formatInr(h.ltp)}</td>
                    <td className="py-2.5 px-2 text-right font-medium">{formatInr(h.current)}</td>
                    <td className={`py-2.5 px-2 text-right font-semibold ${h.pnl >= 0 ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>
                      {h.pnl >= 0 ? '+' : ''}{formatInr(h.pnl)} ({h.pnlPct.toFixed(1)}%)
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <button type="button" onClick={() => setHoldings((p) => p.filter((x) => x.id !== h.id))} className="text-slate-400 hover:text-[#B91C1C] cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-4 bg-white border border-[#E3EAE6] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[#14213D] mb-2">Portfolio Allocation</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={allocationData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2}>
                  {allocationData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(val: unknown) => formatInr(Number(val))} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1 text-xs mt-2">
            {allocationData.map((a, i) => (
              <div key={a.name} className="flex justify-between">
                <span className="flex items-center gap-2 text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                  {a.name}
                </span>
                <span className="font-mono tabular-nums text-slate-600">{totalCurrent > 0 ? ((a.value / totalCurrent) * 100).toFixed(1) : 0}%</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Trade Journal */}
      <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4">
        <h2 className="text-base font-semibold text-[#14213D]">Trade Journal & Mistakes Log</h2>
        <form onSubmit={addTrade} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-2 text-xs pb-3 border-b border-slate-100">
          <select value={tSym} onChange={(e) => setTSym(e.target.value)} className="h-9 px-2 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg">
            {TRADER_INSTRUMENTS.map((i) => <option key={i.symbol} value={i.symbol}>{i.symbol}</option>)}
          </select>
          <select value={tDir} onChange={(e) => setTDir(e.target.value as 'Long' | 'Short')} className="h-9 px-2 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg">
            <option value="Long">Long</option>
            <option value="Short">Short</option>
          </select>
          <input type="number" step="0.05" value={tEntry} onChange={(e) => setTEntry(Number(e.target.value))} placeholder="Entry" className="h-9 px-2 font-mono bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
          <input type="number" step="0.05" value={tExit} onChange={(e) => setTExit(Number(e.target.value))} placeholder="Exit" className="h-9 px-2 font-mono bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
          <input type="number" min={1} value={tQty} onChange={(e) => setTQty(Number(e.target.value))} placeholder="Qty" className="h-9 px-2 font-mono bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
          <input value={tStrategy} onChange={(e) => setTStrategy(e.target.value)} placeholder="Strategy" className="h-9 px-2 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
          <input value={tMistake} onChange={(e) => setTMistake(e.target.value)} placeholder="Mistake (if any)" className="h-9 px-2 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg md:col-span-2" />
          <input value={tNotes} onChange={(e) => setTNotes(e.target.value)} placeholder="Trade notes / lessons learned" className="h-9 px-2 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg md:col-span-3" />
          <button type="submit" className="h-9 px-3 rounded-lg bg-[#14213D] text-white font-medium cursor-pointer">Log Trade</button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E3EAE6] text-left text-slate-500 font-medium">
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 px-2">Symbol</th>
                <th className="py-2 px-2">Side</th>
                <th className="py-2 px-2 text-right">Entry / Exit</th>
                <th className="py-2 px-2 text-right">Net P&L</th>
                <th className="py-2 px-2">Strategy</th>
                <th className="py-2 pl-2">Mistakes & Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EAE6]">
              {trades.map((t, idx) => {
                const net = journalStats.pnls[idx] ?? 0;
                return (
                  <tr key={t.id}>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">{t.date}</td>
                    <td className="py-2.5 px-2 font-semibold text-[#14213D]">{t.symbol}</td>
                    <td className={`py-2.5 px-2 font-medium ${t.direction === 'Long' ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>{t.direction}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">{t.entryPrice} → {t.exitPrice} (x{t.qty})</td>
                    <td className={`py-2.5 px-2 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${net >= 0 ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>
                      {net >= 0 ? '+' : ''}{formatInr(net)}
                    </td>
                    <td className="py-2.5 px-2 text-slate-700">{t.strategy}</td>
                    <td className="py-2.5 pl-2 text-slate-600">
                      {t.mistakes !== 'None' && <span className="text-[#B45309] font-medium">[{t.mistakes}] </span>}
                      {t.notes}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
