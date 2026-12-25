import React, { useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useNexus } from '../../context/NexusContext';
import { formatInr } from '../../utils/formatters';
import { DataNoticeBar, PageHeader } from '../../components/common/Primitives';

export function ForecastLabPage() {
  const { forecasts } = useNexus();
  const [selectedId, setSelectedId] = useState(forecasts[0].id);
  const fc = forecasts.find((f) => f.id === selectedId) || forecasts[0];

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Investor Intelligence · Scenario & Forecast Lab"
        title="Uncertain Scenario Ranges & Backtest Metrics"
        description="Illustrative walk-forward baseline models displaying bull, base, and bear ranges — never single target prices or personalised buy/sell recommendations."
      />

      <DataNoticeBar text="Forecasts are uncertain baseline scenarios, not guaranteed returns or regulated investment research/advisory instructions." />

      <div className="flex flex-wrap gap-2">
        {forecasts.map((item) => {
          const active = item.id === fc.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`px-4 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active ? 'bg-[#14213D] text-white border-[#14213D]' : 'bg-white text-[#14213D] border-[#E3EAE6] hover:bg-slate-50'
              }`}
            >
              {item.targetName} · {item.horizonMonths}M Horizon
            </button>
          );
        })}
      </div>

      {/* Scenario Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
          <div className="text-xs text-slate-500">Current Reference ({fc.symbolOrUnit})</div>
          <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-[#14213D]">{formatInr(fc.baseValue)}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">As of {fc.asOf}</div>
        </div>
        <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
          <div className="text-xs text-[#0F5C45] font-medium">Bull Scenario Range ({fc.horizonMonths}M)</div>
          <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#14213D]">
            {formatInr(fc.bullRange[0])} – {formatInr(fc.bullRange[1])}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Favourable execution & input trends</div>
        </div>
        <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
          <div className="text-xs text-[#0F5C45] font-medium">Base Scenario Range ({fc.horizonMonths}M)</div>
          <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#14213D]">
            {formatInr(fc.baseRange[0])} – {formatInr(fc.baseRange[1])}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Trend continuation baseline</div>
        </div>
        <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
          <div className="text-xs text-[#B91C1C] font-medium">Bear Scenario Range ({fc.horizonMonths}M)</div>
          <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#14213D]">
            {formatInr(fc.bearRange[0])} – {formatInr(fc.bearRange[1])}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Cost pressure or project delays</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-8 bg-white border border-[#E3EAE6] rounded-xl p-5">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#14213D]">{fc.targetName} — Scenario Trajectory</h2>
              <p className="text-xs text-slate-500">
                {fc.modelVersion} · Training cutoff {fc.trainingCutoff}
              </p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={fc.series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE6" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} domain={['dataMin * 0.94', 'dataMax * 1.04']} />
                <Tooltip formatter={(val: unknown) => (val === null || val === undefined ? '—' : formatInr(Number(val)))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="actual" stroke="#14213D" strokeWidth={2.5} name="Observed (Sample)" dot={{ r: 3 }} connectNulls={false} />
                <Line type="monotone" dataKey="bull" stroke="#0F5C45" strokeWidth={2} strokeDasharray="5 4" name="Bull" connectNulls={false} />
                <Line type="monotone" dataKey="base" stroke="#0F5C45" strokeWidth={2} strokeDasharray="5 4" name="Base" connectNulls={false} />
                <Line type="monotone" dataKey="bear" stroke="#B91C1C" strokeWidth={2} strokeDasharray="5 4" name="Bear" connectNulls={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-4 bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#14213D]">Walk-Forward Backtest Metrics</h2>
          <dl className="divide-y divide-[#E3EAE6] text-xs">
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">MAE</dt>
              <dd className="font-mono tabular-nums font-medium text-[#14213D]">{fc.backtestMetrics.maePct}%</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">RMSE</dt>
              <dd className="font-mono tabular-nums font-medium text-[#14213D]">{fc.backtestMetrics.rmsePct}%</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Directional Hit Rate</dt>
              <dd className="font-mono tabular-nums font-medium text-[#14213D]">{fc.backtestMetrics.directionalHitRatePct}%</dd>
            </div>
            <div className="py-2.5">
              <dt className="text-slate-500">Sample Period</dt>
              <dd className="text-[#14213D] mt-0.5">{fc.backtestMetrics.samplePeriods}</dd>
            </div>
            <div className="py-2.5">
              <dt className="text-slate-500">Baseline Comparison</dt>
              <dd className="text-[#14213D] mt-0.5">{fc.backtestMetrics.baselineComparison}</dd>
            </div>
          </dl>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[#14213D] mb-1">Associated Drivers (Not Proof of Causation)</h2>
          <p className="text-xs text-slate-500 mb-3">Feature contributions linked to monitored tender, filing, and commodity inputs</p>
          <div className="divide-y divide-[#E3EAE6]">
            {fc.drivers.map((d, i) => (
              <div key={i} className="py-3">
                <div className="flex items-center justify-between gap-2 text-sm font-medium text-[#14213D]">
                  <span>{d.name}</span>
                  <span className={`text-xs capitalize ${d.direction === 'positive' ? 'text-[#0F5C45]' : d.direction === 'negative' ? 'text-[#B91C1C]' : 'text-slate-500'}`}>
                    {d.direction}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{d.note}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[#14213D] mb-3">Model Risks & Assumptions</h2>
          <ul className="space-y-2 text-sm text-slate-700">
            {fc.risks.map((r, i) => (
              <li key={i}>• {r}</li>
            ))}
          </ul>
          <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500">
            No future filings or unannounced contract awards are leaked into backtest splits. Models degrade across regime shifts and must be reviewed periodically.
          </p>
        </section>
      </div>
    </div>
  );
}
