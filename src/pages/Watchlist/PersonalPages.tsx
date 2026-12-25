import React, { useState } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { formatCrore, formatDateShort, formatInr } from '../../utils/formatters';
import { PageHeader, StatusLabel } from '../../components/common/Primitives';
import type { AlertRule, PipelineStage } from '../../types';

export function WatchlistsPage() {
  const {
    projects,
    tenders,
    companies,
    materials,
    savedProjectIds,
    savedTenderIds,
    savedCompanyIds,
    savedMaterialIds,
    toggleSaveProject,
    toggleSaveTender,
    toggleSaveCompany,
    toggleSaveMaterial,
    tenderPipeline,
    setTenderPipelineStage,
    navigate,
  } = useNexus();

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Personal · Watchlists & Pipeline"
        title="Saved Entities & Bid Pipeline"
        description="Track followed companies, government projects, materials, and your tender preparation pipeline across browser sessions."
      />

      {/* Saved Tenders with Pipeline Selector */}
      <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
        <h2 className="text-base font-semibold text-[#14213D] mb-3">Saved Tender Pipeline ({savedTenderIds.length})</h2>
        {savedTenderIds.length === 0 ? (
          <p className="text-xs text-slate-500">No saved tenders yet. Bookmark tenders in Procurement to manage your pipeline.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E3EAE6] text-left text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">Tender</th>
                  <th className="py-2.5 pr-4">Closing</th>
                  <th className="py-2.5 pr-4 text-right">Est. Value</th>
                  <th className="py-2.5 pr-4">Pipeline Stage</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE6]">
                {savedTenderIds.map((id) => {
                  const t = tenders.find((x) => x.id === id);
                  if (!t) return null;
                  return (
                    <tr key={id}>
                      <td className="py-3 pr-4">
                        <button type="button" onClick={() => navigate(`/tenders/${t.id}`)} className="font-medium text-[#14213D] hover:text-[#0F5C45] text-left cursor-pointer">
                          {t.title}
                        </button>
                        <div className="text-xs text-slate-500 font-mono mt-0.5">{t.externalId}</div>
                      </td>
                      <td className="py-3 pr-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">{formatDateShort(t.closingAt)}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums whitespace-nowrap">{formatCrore(t.estimatedValueCr, 1)}</td>
                      <td className="py-3 pr-4">
                        <select
                          value={tenderPipeline[id] || 'discovered'}
                          onChange={(e) => setTenderPipelineStage(id, e.target.value as PipelineStage)}
                          className="h-8 px-2 text-xs bg-[#F5F7F6] border border-[#E3EAE6] rounded-md"
                        >
                          <option value="discovered">Discovered</option>
                          <option value="reviewing">Reviewing</option>
                          <option value="preparing">Preparing</option>
                          <option value="submitted_externally">Submitted Externally</option>
                          <option value="outcome">Outcome</option>
                        </select>
                      </td>
                      <td className="py-3 text-right">
                        <button type="button" onClick={() => toggleSaveTender(id)} className="text-xs text-[#B91C1C] hover:underline cursor-pointer">
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Saved Companies */}
        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[#14213D] mb-3">Companies ({savedCompanyIds.length})</h2>
          <div className="divide-y divide-[#E3EAE6]">
            {savedCompanyIds.map((id) => {
              const c = companies.find((x) => x.id === id);
              if (!c) return null;
              return (
                <div key={id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <button type="button" onClick={() => navigate(`/companies/${c.id}`)} className="font-medium text-[#14213D] hover:text-[#0F5C45] truncate block cursor-pointer">
                      {c.name}
                    </button>
                    <span className="font-mono text-slate-500">{formatInr(c.currentPriceInr)}</span>
                  </div>
                  <button type="button" onClick={() => toggleSaveCompany(id)} className="text-slate-400 hover:text-[#B91C1C] cursor-pointer">
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Saved Projects */}
        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[#14213D] mb-3">Projects ({savedProjectIds.length})</h2>
          <div className="divide-y divide-[#E3EAE6]">
            {savedProjectIds.map((id) => {
              const p = projects.find((x) => x.id === id);
              if (!p) return null;
              return (
                <div key={id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <button type="button" onClick={() => navigate(`/projects/${p.id}`)} className="font-medium text-[#14213D] hover:text-[#0F5C45] text-left cursor-pointer">
                      {p.name}
                    </button>
                    <div className="mt-0.5"><StatusLabel status={p.stage} showIcon={false} /></div>
                  </div>
                  <button type="button" onClick={() => toggleSaveProject(id)} className="text-slate-400 hover:text-[#B91C1C] cursor-pointer shrink-0">
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Saved Materials */}
        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[#14213D] mb-3">Materials ({savedMaterialIds.length})</h2>
          <div className="divide-y divide-[#E3EAE6]">
            {savedMaterialIds.map((id) => {
              const m = materials.find((x) => x.id === id);
              if (!m) return null;
              return (
                <div key={id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <button type="button" onClick={() => navigate('/materials')} className="font-medium text-[#14213D] hover:text-[#0F5C45] cursor-pointer">
                      {m.name}
                    </button>
                    <div className="font-mono text-slate-500">{formatInr(m.currentPriceInr)} {m.unit}</div>
                  </div>
                  <button type="button" onClick={() => toggleSaveMaterial(id)} className="text-slate-400 hover:text-[#B91C1C] cursor-pointer">
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

export function AlertsPage() {
  const { alertRules, addAlertRule, toggleAlertRule, deleteAlertRule, alertEvents, markAlertRead, markAllAlertsRead, navigate } = useNexus();
  const [title, setTitle] = useState('');
  const [type, setType] = useState<AlertRule['type']>('new_tender');
  const [target, setTarget] = useState('');
  const [channel, setChannel] = useState<AlertRule['channel']>('In-app');
  const [quietHours, setQuietHours] = useState('22:00 – 07:00 IST');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !target.trim()) return;
    addAlertRule({ title: title.trim(), type, target: target.trim(), channel, quietHours, enabled: true });
    setTitle('');
    setTarget('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Personal · Alerts & Notification Rules"
        title="Alert Rules & History"
        description="Configure in-app rules for new tenders, corrigenda, closing deadlines, project updates, company disclosures, and material thresholds."
        actions={
          <button
            type="button"
            onClick={markAllAlertsRead}
            className="px-3.5 py-2 rounded-lg border border-[#E3EAE6] bg-white text-xs font-medium text-[#14213D] hover:bg-slate-50 cursor-pointer"
          >
            Mark All Read
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Create Rule */}
        <form onSubmit={handleAdd} className="lg:col-span-4 bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-3">
          <h2 className="text-base font-semibold text-[#14213D]">Create Alert Rule</h2>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Rule Name</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Rajasthan Solar Tenders" className="w-full h-9 px-3 text-sm bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Event Type</label>
            <select value={type} onChange={(e) => setType(e.target.value as AlertRule['type'])} className="w-full h-9 px-3 text-xs bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg">
              <option value="new_tender">New Tender</option>
              <option value="corrigendum">Corrigendum</option>
              <option value="closing_soon">Closing Soon</option>
              <option value="award_announced">Award Announced</option>
              <option value="project_update">Project Cost / Progress Update</option>
              <option value="company_disclosure">Company Disclosure</option>
              <option value="commodity_threshold">Commodity Threshold</option>
              <option value="supplier_rfq">Supplier RFQ Update</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Target / Condition</label>
            <input required value={target} onChange={(e) => setTarget(e.target.value)} placeholder="e.g. TMT Steel > ₹63,000 / MT" className="w-full h-9 px-3 text-sm bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Channel</label>
              <select value={channel} onChange={(e) => setChannel(e.target.value as AlertRule['channel'])} className="w-full h-9 px-2 text-xs bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg">
                <option value="In-app">In-app</option>
                <option value="In-app + Email digest">In-app + Email</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Quiet Hours</label>
              <input value={quietHours} onChange={(e) => setQuietHours(e.target.value)} className="w-full h-9 px-2 text-xs font-mono bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
            </div>
          </div>
          <button type="submit" className="w-full py-2 px-4 rounded-lg bg-[#0F5C45] text-white text-xs font-medium hover:bg-[#0B4635] inline-flex items-center justify-center gap-1.5 cursor-pointer">
            <Plus className="w-3.5 h-3.5" />
            <span>Add Alert Rule</span>
          </button>
        </form>

        {/* Active Rules + History */}
        <div className="lg:col-span-8 space-y-5">
          <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
            <h2 className="text-base font-semibold text-[#14213D] mb-3">Active Rules ({alertRules.length})</h2>
            <div className="divide-y divide-[#E3EAE6]">
              {alertRules.map((rule) => (
                <div key={rule.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium text-[#14213D]">{rule.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {rule.target} · {rule.channel} · Quiet: {rule.quietHours}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleAlertRule(rule.id)}
                      className={`text-xs font-medium cursor-pointer ${rule.enabled ? 'text-[#0F5C45]' : 'text-slate-400'}`}
                    >
                      {rule.enabled ? 'Enabled' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      aria-label="Delete rule"
                      onClick={() => deleteAlertRule(rule.id)}
                      className="text-slate-400 hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
            <h2 className="text-base font-semibold text-[#14213D] mb-3">Notification History</h2>
            <div className="divide-y divide-[#E3EAE6]">
              {alertEvents.map((ev) => (
                <div key={ev.id} className={`py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 ${ev.read ? '' : 'opacity-100'}`}>
                  <div>
                    <div className="text-sm font-medium text-[#14213D]">{ev.title}</div>
                    <p className="text-xs text-slate-600 mt-0.5">{ev.detail}</p>
                    <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">{ev.timestamp}</div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {!ev.read && (
                      <button type="button" onClick={() => markAlertRead(ev.id)} className="text-xs font-medium text-[#0F5C45] hover:underline cursor-pointer">
                        Mark read
                      </button>
                    )}
                    {ev.linkRoute && (
                      <button type="button" onClick={() => navigate(ev.linkRoute!)} className="text-xs font-medium text-[#14213D] hover:text-[#0F5C45] cursor-pointer">
                        Open
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
