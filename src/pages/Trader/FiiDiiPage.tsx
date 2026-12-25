import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FII_DII_DAILY, FII_DII_MONTHLY, FII_DII_WEEKLY } from '../../data/traderData';
import { DataNoticeBar, ExternalPortalLink, KpiMetric, PageHeader, VerificationTag } from '../../components/common/Primitives';

export function FiiDiiPage() {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const rows = period === 'daily' ? FII_DII_DAILY : period === 'weekly' ? FII_DII_WEEKLY : FII_DII_MONTHLY;

  const latest = rows[0];
  const chartData = useMemo(() => [...rows].reverse(), [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Trader Intelligence · Institutional Flows"
        title="FII / DII Cash & Derivatives Activity"
        description="Track Foreign Institutional (FII/FPI) and Domestic Institutional (DII) buying, selling, and net flow across daily, weekly, and monthly horizons."
        actions={
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer capitalize ${
                  period === p ? 'bg-white text-[#14213D] shadow-sm' : 'text-slate-600'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        }
      />

      <DataNoticeBar text="Sample institutional figures only. Always verify Provisional vs Final cash & derivatives sheets directly on NSE Market Data Portal and SEBI." />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiMetric
          label={`FII Net Cash (${latest.label})`}
          value={`${latest.fiiNetCr >= 0 ? '+' : ''}₹${latest.fiiNetCr.toLocaleString('en-IN')} Cr`}
          meta={`Buy ₹${latest.fiiBuyCr.toLocaleString('en-IN')} · Sell ₹${latest.fiiSellCr.toLocaleString('en-IN')} · ${latest.status}`}
        />
        <KpiMetric
          label={`DII Net Cash (${latest.label})`}
          value={`${latest.diiNetCr >= 0 ? '+' : ''}₹${latest.diiNetCr.toLocaleString('en-IN')} Cr`}
          meta={`Buy ₹${latest.diiBuyCr.toLocaleString('en-IN')} · Sell ₹${latest.diiSellCr.toLocaleString('en-IN')} · ${latest.status}`}
        />
        <KpiMetric
          label={`Combined Cash Flow (${latest.label})`}
          value={`${latest.fiiNetCr + latest.diiNetCr >= 0 ? '+' : ''}₹${(latest.fiiNetCr + latest.diiNetCr).toLocaleString('en-IN')} Cr`}
          meta="FII + DII net liquidity offset"
        />
        <KpiMetric
          label={`FII Derivatives Net (${latest.label})`}
          value={`${latest.derivativesFiiNetCr >= 0 ? '+' : ''}₹${latest.derivativesFiiNetCr.toLocaleString('en-IN')} Cr`}
          meta="Index + stock futures net change"
        />
      </div>

      <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#14213D]">Cash Market vs. FII Derivatives Net Flow (₹ Crore)</h2>
            <p className="text-xs text-slate-500">Grouped institutional positioning across {period} windows</p>
          </div>
          <ExternalPortalLink href={latest.sourceUrl} label="NSE Market Data Portal" className="text-xs" />
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE6" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
              <ReferenceLine y={0} stroke="#94A3B8" />
              <Tooltip formatter={(val: unknown) => `₹${Number(val).toLocaleString('en-IN')} Cr`} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="fiiNetCr" fill="#B91C1C" name="FII Cash Net" radius={[3, 3, 0, 0]} />
              <Bar dataKey="diiNetCr" fill="#0F5C45" name="DII Cash Net" radius={[3, 3, 0, 0]} />
              <Bar dataKey="derivativesFiiNetCr" fill="#0F5C45" name="FII Derivatives Net" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="bg-white border border-[#E3EAE6] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-[#E3EAE6] text-left font-medium text-slate-500">
                <th className="py-3 px-4">Period / Date</th>
                <th className="py-3 px-3 text-right">FII Buy</th>
                <th className="py-3 px-3 text-right">FII Sell</th>
                <th className="py-3 px-3 text-right">FII Net</th>
                <th className="py-3 px-3 text-right">DII Buy</th>
                <th className="py-3 px-3 text-right">DII Sell</th>
                <th className="py-3 px-3 text-right">DII Net</th>
                <th className="py-3 px-3 text-right">FII Deriv. Net</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EAE6] font-mono tabular-nums">
              {rows.map((r) => (
                <tr key={r.date} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-sans font-medium text-[#14213D] whitespace-nowrap">{r.label}</td>
                  <td className="py-3 px-3 text-right">₹{r.fiiBuyCr.toLocaleString('en-IN')}</td>
                  <td className="py-3 px-3 text-right">₹{r.fiiSellCr.toLocaleString('en-IN')}</td>
                  <td className={`py-3 px-3 text-right font-semibold ${r.fiiNetCr >= 0 ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>
                    {r.fiiNetCr >= 0 ? '+' : ''}₹{r.fiiNetCr.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 text-right">₹{r.diiBuyCr.toLocaleString('en-IN')}</td>
                  <td className="py-3 px-3 text-right">₹{r.diiSellCr.toLocaleString('en-IN')}</td>
                  <td className={`py-3 px-3 text-right font-semibold ${r.diiNetCr >= 0 ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>
                    {r.diiNetCr >= 0 ? '+' : ''}₹{r.diiNetCr.toLocaleString('en-IN')}
                  </td>
                  <td className={`py-3 px-3 text-right font-medium ${r.derivativesFiiNetCr >= 0 ? 'text-[#0F5C45]' : 'text-[#B45309]'}`}>
                    {r.derivativesFiiNetCr >= 0 ? '+' : ''}₹{r.derivativesFiiNetCr.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-4 font-sans">
                    <VerificationTag status={r.status === 'Final' ? 'Delayed' : 'Estimated'} dataType={r.status} />
                  </td>
                  <td className="py-3 px-4 font-sans text-right">
                    <ExternalPortalLink href={r.sourceUrl} label="Verify" className="text-[11px]" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
