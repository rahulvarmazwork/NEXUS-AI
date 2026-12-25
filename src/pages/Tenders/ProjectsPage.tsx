import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, Bookmark, Search } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { formatCrore, formatDateShort } from '../../utils/formatters';
import {
  DataNoticeBar,
  EmptyState,
  ExternalPortalLink,
  PageHeader,
  StatusLabel,
} from '../../components/common/Primitives';

export function ProjectsPage({ selectedId }: { selectedId?: string }) {
  const {
    projects,
    tenders,
    companies,
    savedProjectIds,
    toggleSaveProject,
    navigate,
  } = useNexus();

  const [query, setQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState('All');
  const [stateFilter, setStateFilter] = useState('All');
  const [stageFilter, setStageFilter] = useState('All');
  const [minCost, setMinCost] = useState(0);

  const project = useMemo(
    () => (selectedId ? projects.find((p) => p.id === selectedId) : undefined),
    [selectedId, projects]
  );

  const states = useMemo(() => ['All', ...Array.from(new Set(projects.map((p) => p.state)))], [projects]);
  const sectors = useMemo(() => ['All', ...Array.from(new Set(projects.map((p) => p.sector)))], [projects]);
  const stages = ['All', 'proposed', 'approved', 'ongoing', 'delayed', 'completed'];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (sectorFilter !== 'All' && p.sector !== sectorFilter) return false;
      if (stateFilter !== 'All' && p.state !== stateFilter) return false;
      if (stageFilter !== 'All' && p.stage !== stageFilter) return false;
      if (p.revisedCostCr < minCost) return false;
      if (q && !(p.name.toLowerCase().includes(q) || p.authority.toLowerCase().includes(q) || p.externalId.toLowerCase().includes(q) || p.district.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });
  }, [projects, query, sectorFilter, stateFilter, stageFilter, minCost]);

  // Detail View (/projects/[id])
  if (selectedId && project) {
    const linkedTenders = tenders.filter((t) => project.linkedTenderIds.includes(t.id));
    const linkedCompanies = companies.filter((c) => project.linkedCompanyIds.includes(c.id));
    const isSaved = savedProjectIds.includes(project.id);

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => navigate('/projects')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#14213D] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Project Explorer</span>
        </button>

        <PageHeader
          kicker={`${project.externalId} · ${project.sector} · ${project.state}`}
          title={project.name}
          description={project.summary}
          actions={
            <>
              <button
                type="button"
                onClick={() => toggleSaveProject(project.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  isSaved
                    ? 'bg-[#14213D] text-white border-[#14213D]'
                    : 'bg-white text-[#14213D] border-[#E3EAE6] hover:bg-slate-50'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{isSaved ? 'Saved' : 'Save Project'}</span>
              </button>
              <ExternalPortalLink
                href={project.sourceUrl}
                label={`Source: ${project.sourceName}`}
                className="px-3.5 py-2 rounded-lg border border-[#E3EAE6] bg-white text-xs"
              />
            </>
          }
        />

        <DataNoticeBar text={project.evidenceNote} />

        {/* Key Facts Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Project Stage</div>
            <div className="mt-2"><StatusLabel status={project.stage} /></div>
          </div>
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Approved Cost</div>
            <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#14213D]">{formatCrore(project.approvedCostCr)}</div>
          </div>
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Revised Cost</div>
            <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#14213D]">{formatCrore(project.revisedCostCr)}</div>
          </div>
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Physical Progress</div>
            <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#14213D]">{project.physicalProgressPct}%</div>
          </div>
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Target Completion</div>
            <div className="mt-1.5 text-base font-semibold font-mono tabular-nums text-[#14213D]">{project.expectedCompletion}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Milestones Timeline */}
          <section className="lg:col-span-6 bg-white border border-[#E3EAE6] rounded-xl p-5">
            <h2 className="text-base font-semibold text-[#14213D] mb-1">Stage & Milestone History</h2>
            <p className="text-xs text-slate-500 mb-4">Project milestones tracked separately from procurement tenders</p>
            <ol className="space-y-4">
              {project.milestones.map((m, i) => (
                <li key={i} className="pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#14213D]">{m.label}</span>
                    <span className="text-xs font-mono tabular-nums text-slate-500">{formatDateShort(m.date)}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{m.note}</p>
                  <div className="mt-1.5 flex items-center justify-between">
                    <StatusLabel status={m.stage} showIcon={false} />
                    <ExternalPortalLink href={m.sourceUrl} label="Verify source" className="text-xs" />
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Cost Revision Chart */}
          <section className="lg:col-span-6 bg-white border border-[#E3EAE6] rounded-xl p-5 flex flex-col">
            <h2 className="text-base font-semibold text-[#14213D] mb-1">Cost Revision History</h2>
            <p className="text-xs text-slate-500 mb-4">Sanctioned vs. revised cost estimate (₹ Crore)</p>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={project.costHistory} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE6" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#475569' }} domain={['dataMin - 150', 'dataMax + 150']} />
                  <Tooltip formatter={(val: unknown) => formatCrore(Number(val))} />
                  <Area type="monotone" dataKey="estimatedCr" stroke="#94A3B8" fill="#F1F5F9" name="Sanctioned" />
                  <Area type="monotone" dataKey="revisedCr" stroke="#0F5C45" fill="#DBEAFE" name="Revised" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100">
              <div className="text-xs font-medium text-slate-500 mb-1.5">Key Materials Referenced</div>
              <div className="text-xs text-slate-700">{project.requiredMaterials.join(' · ')}</div>
            </div>
          </section>
        </div>

        {/* Linked Tenders */}
        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-semibold text-[#14213D]">Linked Procurement Tenders</h2>
              <p className="text-xs text-slate-500">Tender publication and award statuses are tracked independently of project approval.</p>
            </div>
            <button type="button" onClick={() => navigate('/tenders')} className="text-xs font-medium text-[#0F5C45] hover:underline cursor-pointer">
              Browse all tenders
            </button>
          </div>
          {linkedTenders.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              No procurement tender has been published for this project yet. Current project stage: <span className="font-medium text-[#14213D]">{project.stage}</span>.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E3EAE6] text-left text-xs font-medium text-slate-500">
                    <th className="py-2.5 pr-4">Tender ID</th>
                    <th className="py-2.5 pr-4">Title</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4 text-right">Est. Value</th>
                    <th className="py-2.5 pr-4">Closing Date</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EAE6]">
                  {linkedTenders.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600">{t.externalId}</td>
                      <td className="py-3 pr-4 font-medium text-[#14213D]">{t.title}</td>
                      <td className="py-3 pr-4"><StatusLabel status={t.status} /></td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{formatCrore(t.estimatedValueCr, 1)}</td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600">{formatDateShort(t.closingAt)}</td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => navigate(`/tenders/${t.id}`)}
                          className="text-xs font-medium text-[#0F5C45] hover:underline cursor-pointer"
                        >
                          Open tender
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Linked Companies */}
        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[#14213D] mb-3">Associated Listed Companies</h2>
          <div className="divide-y divide-[#E3EAE6]">
            {linkedCompanies.map((c) => {
              const exp = c.exposures.find((e) => e.projectId === project.id);
              return (
                <div key={c.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <button
                      type="button"
                      onClick={() => navigate(`/companies/${c.id}`)}
                      className="text-sm font-medium text-[#14213D] hover:text-[#0F5C45] cursor-pointer"
                    >
                      {c.name}
                    </button>
                    <div className="text-xs text-slate-500 mt-0.5">
                      NSE: {c.nseSymbol} · {c.sector}
                      {exp ? ` · Relation: ${exp.relation.replace(/_/g, ' ')}` : ' · Sector material exposure (unconfirmed)'}
                    </div>
                  </div>
                  <StatusLabel status={exp?.status || 'candidate'} />
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // List View (/projects)
  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Government Intelligence · Project Explorer"
        title="Infrastructure & Capital Projects"
        description="Track Central and State government project stages separately from published tender notices. Every record links to its official monitoring portal."
      />

      {/* Filter Bar */}
      <div className="bg-white border border-[#E3EAE6] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by project, authority, district, ID..."
            className="w-full h-9 pl-9 pr-3 text-sm bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg focus:outline-none focus:bg-white focus:border-[#0F5C45]"
          />
        </div>
        <select
          aria-label="Filter by state"
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="h-9 px-3 text-xs font-medium bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg"
        >
          {states.map((s) => (
            <option key={s} value={s}>{s === 'All' ? 'All States / UTs' : s}</option>
          ))}
        </select>
        <select
          aria-label="Filter by sector"
          value={sectorFilter}
          onChange={(e) => setSectorFilter(e.target.value)}
          className="h-9 px-3 text-xs font-medium bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg"
        >
          {sectors.map((s) => (
            <option key={s} value={s}>{s === 'All' ? 'All Sectors' : s}</option>
          ))}
        </select>
        <select
          aria-label="Filter by project stage"
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="h-9 px-3 text-xs font-medium bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg"
        >
          {stages.map((s) => (
            <option key={s} value={s}>{s === 'All' ? 'All Stages' : s.charAt(0).toUpperCase() + s.slice(1)}</option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <span>Showing <strong className="font-mono tabular-nums text-[#14213D]">{filtered.length}</strong> of {projects.length} projects</span>
        <label className="flex items-center gap-2">
          <span>Min revised cost:</span>
          <select
            value={minCost}
            onChange={(e) => setMinCost(Number(e.target.value))}
            className="px-2 py-1 bg-white border border-[#E3EAE6] rounded-md font-mono tabular-nums text-xs"
          >
            <option value={0}>Any</option>
            <option value={1000}>₹1,000 Cr+</option>
            <option value={2500}>₹2,500 Cr+</option>
            <option value={4000}>₹4,000 Cr+</option>
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No projects match your filters"
          description="Try broadening your state, sector, or minimum project value filters."
          actionLabel="Reset filters"
          onAction={() => {
            setQuery('');
            setSectorFilter('All');
            setStateFilter('All');
            setStageFilter('All');
            setMinCost(0);
          }}
        />
      ) : (
        <div className="bg-white border border-[#E3EAE6] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-[#E3EAE6] text-left text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4 text-right">Revised Cost</th>
                  <th className="py-3 px-4 text-right">Progress</th>
                  <th className="py-3 px-4">Tenders</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4 text-right">Watchlist</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE6]">
                {filtered.map((p) => {
                  const saved = savedProjectIds.includes(p.id);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 max-w-sm">
                        <button
                          type="button"
                          onClick={() => navigate(`/projects/${p.id}`)}
                          className="font-medium text-[#14213D] hover:text-[#0F5C45] text-left cursor-pointer"
                        >
                          {p.name}
                        </button>
                        <div className="text-xs text-slate-500 mt-0.5">{p.authority} · {p.sector}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        <div>{p.state}</div>
                        <div className="text-slate-400">{p.district}</div>
                      </td>
                      <td className="py-3.5 px-4"><StatusLabel status={p.stage} /></td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-[#14213D] whitespace-nowrap">
                        {formatCrore(p.revisedCostCr)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {p.physicalProgressPct}%
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {p.linkedTenderIds.length} linked
                      </td>
                      <td className="py-3.5 px-4">
                        <ExternalPortalLink href={p.sourceUrl} label={p.sourceName} className="text-xs" />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => toggleSaveProject(p.id)}
                          className={`text-xs font-medium cursor-pointer whitespace-nowrap ${saved ? 'text-[#0F5C45]' : 'text-[#0F5C45] hover:underline'}`}
                        >
                          {saved ? 'Saved' : 'Save'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
