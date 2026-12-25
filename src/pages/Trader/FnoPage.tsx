import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildFnoSnapshot } from '../../data/traderData';
import { formatInr } from '../../utils/formatters';
import { DataNoticeBar, ExternalPortalLink, KpiMetric, PageHeader, VerificationTag } from '../../components/common/Primitives';

const FNO_SYMBOLS = ['NIFTY 50', 'BANKNIFTY', 'RELIANCE', 'LT'];

export function FnoPage() {
  const [symbol, setSymbol] = useState('NIFTY 50');
  const [expiry, setExpiry] = useState('31 Dec 2026');
  const [showGreeks, setShowGreeks] = useState(false);

  const snapshot = useMemo(() => buildFnoSnapshot(symbol, expiry), [symbol, expiry]);
  const basis = snapshot.futuresPrice - snapshot.spot;

  const oiChartData = useMemo(
    () =>
      snapshot.chain.map((row) => ({
        strike: String(row.strike),
        callOiL: Number((row.callOi / 1e5).toFixed(2)),
        putOiL: Number((row.putOi / 1e5).toFixed(2)),
      })),
    [snapshot]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Trader Intelligence · F&O Options Chain"
        title="Derivatives, OI & Options Chain Intelligence"
        description="Analyze Put-Call Ratio (PCR), Max Pain, implied volatility, futures premium/discount, option Greeks, and OI buildup across strikes."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select underlying"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="h-9 px-3 text-xs font-semibold bg-white border border-[#E3EAE6] rounded-lg cursor-pointer"
            >
              {FNO_SYMBOLS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              aria-label="Select expiry"
              value={expiry}
              onChange={(e) => setExpiry(e.target.value)}
              className="h-9 px-3 text-xs font-mono bg-white border border-[#E3EAE6] rounded-lg cursor-pointer"
            >
              {snapshot.availableExpiries.map((ex) => (
                <option key={ex} value={ex}>{ex}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowGreeks((g) => !g)}
              className={`h-9 px-3 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                showGreeks ? 'bg-[#14213D] text-white border-[#14213D]' : 'bg-white text-[#14213D] border-[#E3EAE6]'
              }`}
            >
              {showGreeks ? 'Hide Greeks' : 'Show Greeks'}
            </button>
          </div>
        }
      />

      <DataNoticeBar text="Options chain OI and Greeks are estimated illustrative models tied to sample spot prices. Verify live exchange chains before executing derivatives orders." />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <KpiMetric label="Spot Price" value={formatInr(snapshot.spot)} meta={`Lot size: ${snapshot.lotSize}`} />
        <KpiMetric
          label="Futures Price"
          value={formatInr(snapshot.futuresPrice)}
          meta={`${basis >= 0 ? 'Premium' : 'Discount'}: ${basis >= 0 ? '+' : ''}${basis.toFixed(2)} pts`}
        />
        <KpiMetric
          label="Put-Call Ratio (PCR)"
          value={snapshot.pcr.toFixed(2)}
          meta={snapshot.pcr >= 1.1 ? 'Put-heavy OI' : snapshot.pcr <= 0.85 ? 'Call-heavy OI' : 'Balanced OI'}
        />
        <KpiMetric label="Max Pain Strike" value={snapshot.maxPain.toLocaleString('en-IN')} meta={`Expiry: ${snapshot.expiry}`} />
        <KpiMetric label="ATM Implied Vol" value={`${snapshot.atmIv}%`} meta={snapshot.lastUpdated} />
      </div>

      {/* Call vs Put OI Distribution */}
      <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-semibold text-[#14213D]">Call vs. Put Open Interest Distribution (Lakhs)</h2>
            <p className="text-xs text-slate-500">
              <VerificationTag status={snapshot.verification} dataType="Calculated" /> · Max Pain at {snapshot.maxPain.toLocaleString('en-IN')}
            </p>
          </div>
          <ExternalPortalLink href={snapshot.sourceUrl} label="NSE Option Chain" className="text-xs" />
        </div>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={oiChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE6" vertical={false} />
              <XAxis dataKey="strike" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
              <Tooltip formatter={(val: unknown) => `${val} L`} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="callOiL" fill="#B91C1C" name="Call OI (L)" radius={[3, 3, 0, 0]} />
              <Bar dataKey="putOiL" fill="#0F5C45" name="Put OI (L)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Options Chain Matrix */}
      <section className="bg-white border border-[#E3EAE6] rounded-xl overflow-hidden">
        <div className="sm:hidden px-4 py-1.5 text-[11px] text-slate-500 bg-slate-50 border-b border-slate-100">
          Swipe horizontally to compare Calls, Strike, and Puts →
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] font-mono tabular-nums">
            <thead>
              <tr className="bg-slate-100 border-b border-[#E3EAE6] text-slate-600 font-sans">
                <th colSpan={showGreeks ? 7 : 5} className="py-2 px-3 text-center font-semibold text-[#B91C1C]">CALLS (CE)</th>
                <th className="py-2 px-3 text-center font-semibold bg-slate-200/70 text-[#14213D]">STRIKE</th>
                <th colSpan={showGreeks ? 7 : 5} className="py-2 px-3 text-center font-semibold text-[#0F5C45]">PUTS (PE)</th>
              </tr>
              <tr className="bg-slate-50 border-b border-[#E3EAE6] text-right text-slate-500 font-sans">
                <th className="py-2 px-2">Buildup</th>
                <th className="py-2 px-2">OI</th>
                <th className="py-2 px-2">Chg OI</th>
                <th className="py-2 px-2">IV%</th>
                {showGreeks && <th className="py-2 px-2">Delta</th>}
                {showGreeks && <th className="py-2 px-2">Theta</th>}
                <th className="py-2 px-2">LTP</th>
                <th className="py-2 px-3 text-center bg-slate-100 text-[#14213D] font-semibold">Strike</th>
                <th className="py-2 px-2 text-left">LTP</th>
                {showGreeks && <th className="py-2 px-2">Delta</th>}
                {showGreeks && <th className="py-2 px-2">Theta</th>}
                <th className="py-2 px-2">IV%</th>
                <th className="py-2 px-2">Chg OI</th>
                <th className="py-2 px-2">OI</th>
                <th className="py-2 px-2 text-left">Buildup</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EAE6]">
              {snapshot.chain.map((r) => {
                const isMaxPain = r.strike === snapshot.maxPain;
                return (
                  <tr key={r.strike} className={isMaxPain ? 'bg-amber-50/50' : 'hover:bg-slate-50/70'}>
                    <td className="py-2 px-2 font-sans text-right text-[10px] text-slate-500 whitespace-nowrap">{r.callBuildup}</td>
                    <td className="py-2 px-2 text-right">{(r.callOi / 1e5).toFixed(2)}L</td>
                    <td className={`py-2 px-2 text-right ${r.callChgOi >= 0 ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>
                      {r.callChgOi >= 0 ? '+' : ''}{(r.callChgOi / 1e5).toFixed(2)}L
                    </td>
                    <td className="py-2 px-2 text-right">{r.callIv}</td>
                    {showGreeks && <td className="py-2 px-2 text-right">{r.callDelta}</td>}
                    {showGreeks && <td className="py-2 px-2 text-right">{r.callTheta}</td>}
                    <td className="py-2 px-2 text-right font-semibold text-[#14213D]">{r.callLtp.toFixed(2)}</td>

                    <td className="py-2 px-3 text-center font-semibold bg-slate-100/90 text-[#14213D] whitespace-nowrap">
                      {r.strike.toLocaleString('en-IN')}{isMaxPain ? ' *' : ''}
                    </td>

                    <td className="py-2 px-2 text-left font-semibold text-[#14213D]">{r.putLtp.toFixed(2)}</td>
                    {showGreeks && <td className="py-2 px-2 text-right">{r.putDelta}</td>}
                    {showGreeks && <td className="py-2 px-2 text-right">{r.putTheta}</td>}
                    <td className="py-2 px-2 text-right">{r.putIv}</td>
                    <td className={`py-2 px-2 text-right ${r.putChgOi >= 0 ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>
                      {r.putChgOi >= 0 ? '+' : ''}{(r.putChgOi / 1e5).toFixed(2)}L
                    </td>
                    <td className="py-2 px-2 text-right">{(r.putOi / 1e5).toFixed(2)}L</td>
                    <td className="py-2 px-2 font-sans text-left text-[10px] text-slate-500 whitespace-nowrap">{r.putBuildup}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2 border-t border-slate-100 text-[11px] text-slate-500">
          * Denotes Max Pain strike ({snapshot.maxPain.toLocaleString('en-IN')}). Greeks are simplified illustrative estimates (not real-time broker quotes).
        </div>
      </section>
    </div>
  );
}
