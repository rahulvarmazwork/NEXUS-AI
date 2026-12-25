import React, { useState } from 'react';
import {
  CartesianGrid,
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

export function MaterialsPage() {
  const { materials, suppliers, projects, savedMaterialIds, toggleSaveMaterial, navigate } = useNexus();
  const [selectedId, setSelectedId] = useState(materials[0].id);
  const active = materials.find((m) => m.id === selectedId) || materials[0];
  const saved = savedMaterialIds.includes(active.id);

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Investor & Sourcing Intelligence · Materials"
        title="Material Demand & Price Signals"
        description="Track unit prices with basis and source dates. BOQ quantities reflect published project requirements — distinct from actual confirmed purchases."
      />

      <DataNoticeBar text="Material price curves are illustrative sample benchmarks. Confirm spot procurement quotes directly with verified suppliers." />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {materials.map((m) => {
          const isSel = m.id === active.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedId(m.id)}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                isSel ? 'bg-[#14213D] text-white border-[#14213D]' : 'bg-white text-[#14213D] border-[#E3EAE6] hover:border-slate-300'
              }`}
            >
              <div className={`text-xs ${isSel ? 'text-slate-300' : 'text-slate-500'} truncate`}>{m.name}</div>
              <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums">{formatInr(m.currentPriceInr)}</div>
              <div className="mt-0.5 flex items-center justify-between text-[11px]">
                <span className={isSel ? 'text-slate-300' : 'text-slate-500'}>{m.unit}</span>
                <span className={`font-mono tabular-nums ${isSel ? (m.change30dPct >= 0 ? 'text-teal-300' : 'text-rose-300') : (m.change30dPct >= 0 ? 'text-[#0F5C45]' : 'text-[#B91C1C]')}`}>
                  {m.change30dPct >= 0 ? '+' : ''}{m.change30dPct}%
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white border border-[#E3EAE6] rounded-xl p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#14213D]">{active.name}</h2>
              <p className="text-xs text-slate-500">
                {active.marketLocation} · {active.priceBasis} · As of {active.asOf}
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleSaveMaterial(active.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                saved ? 'bg-[#14213D] text-white border-[#14213D]' : 'border-[#E3EAE6] text-[#14213D] hover:bg-slate-50'
              }`}
            >
              {saved ? 'Tracking' : 'Track Material'}
            </button>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={active.history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE6" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} domain={['dataMin * 0.96', 'dataMax * 1.04']} />
                <Tooltip formatter={(val: unknown) => [formatInr(Number(val)), active.unit]} />
                <Line type="monotone" dataKey="price" stroke="#0F5C45" strokeWidth={2.5} dot={{ r: 3, fill: '#0F5C45' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 text-xs text-slate-500">Source basis: {active.sourceName}</div>
        </section>

        <section className="lg:col-span-5 bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#14213D]">BOQ Demand vs. Confirmed Purchase</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg border border-[#E3EAE6]">
              <div className="text-slate-500">Stated BOQ Demand</div>
              <div className="mt-1 text-base font-semibold font-mono tabular-nums text-[#14213D]">
                {active.statedBoqDemand.toLocaleString('en-IN')} {active.estimatedUnit}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Published schedules only</div>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-[#E3EAE6]">
              <div className="text-slate-500">Confirmed Purchased</div>
              <div className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-400">
                {active.confirmedPurchased ?? 'Not disclosed'}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Separate from BOQ estimate</div>
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 mb-1">Demand Clusters</div>
            <div className="text-xs text-slate-700">{active.demandClusters.join(' · ')}</div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500 mb-1">Alternative Specification Note</div>
            <p className="text-xs text-slate-600 leading-relaxed">{active.alternativesNote}</p>
          </div>
          <div className="pt-3 border-t border-slate-100">
            <div className="text-xs font-medium text-slate-500 mb-2">Linked Suppliers</div>
            <div className="space-y-2">
              {suppliers
                .filter((s) => active.linkedSupplierIds.includes(s.id))
                .map((s) => (
                  <div key={s.id} className="flex items-center justify-between text-xs">
                    <button type="button" onClick={() => navigate(`/suppliers/${s.id}`)} className="font-medium text-[#0F5C45] hover:underline cursor-pointer">
                      {s.legalName}
                    </button>
                    <span className="text-slate-500">{s.city}, {s.state}</span>
                  </div>
                ))}
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100">
            <div className="text-xs font-medium text-slate-500 mb-2">Referencing Projects</div>
            <div className="space-y-1.5">
              {projects
                .filter((p) => active.linkedProjectIds.includes(p.id))
                .map((p) => (
                  <button key={p.id} type="button" onClick={() => navigate(`/projects/${p.id}`)} className="block text-xs text-left text-[#14213D] hover:text-[#0F5C45] cursor-pointer">
                    • {p.name}
                  </button>
                ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
