import React, { useMemo, useState } from 'react';
import { ArrowLeft, Bookmark, Scale, Search, FileSearch } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { daysUntil, formatCrore, formatDateShort, formatInr } from '../../utils/formatters';
import {
  DataNoticeBar,
  EmptyState,
  ExternalPortalLink,
  PageHeader,
  StatusLabel,
} from '../../components/common/Primitives';
import { AiScanBanner } from '../../components/common/MotionPrimitives';
import type { PipelineStage } from '../../types';

export function TendersPage({ selectedId }: { selectedId?: string }) {
  const {
    tenders,
    projects,
    savedTenderIds,
    toggleSaveTender,
    tenderPipeline,
    setTenderPipelineStage,
    navigate,
  } = useNexus();

  const [query, setQuery] = useState('');
  const [statusTab, setStatusTab] = useState<'all' | 'open' | 'corrigendum' | 'awarded'>('all');
  const [stateFilter, setStateFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'deadline' | 'value'>('deadline');
  const [aiScanning, setAiScanning] = useState(true);

  const states = useMemo(() => ['All', ...Array.from(new Set(tenders.map((t) => t.state)))], [tenders]);
  const activeCorrigendaCount = useMemo(
    () => tenders.filter((t) => t.status === 'corrigendum' || t.corrigenda.length > 0).length,
    [tenders]
  );

  const tender = useMemo(
    () => (selectedId ? tenders.find((t) => t.id === selectedId) : undefined),
    [selectedId, tenders]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tenders.filter((t) => {
      if (statusTab !== 'all' && t.status !== statusTab) return false;
      if (stateFilter !== 'All' && t.state !== stateFilter) return false;
      if (q && !(t.title.toLowerCase().includes(q) || t.externalId.toLowerCase().includes(q) || t.authority.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'value') return b.estimatedValueCr - a.estimatedValueCr;
      return new Date(a.closingAt).getTime() - new Date(b.closingAt).getTime();
    });
  }, [tenders, query, statusTab, stateFilter, sortBy]);

  if (selectedId && tender) {
    const project = projects.find((p) => p.id === tender.projectId);
    const saved = savedTenderIds.includes(tender.id);
    const days = daysUntil(tender.closingAt);

    return (
      <div key={tender.id} className="space-y-6 nx-page-enter">
        <button
          type="button"
          onClick={() => navigate('/tenders')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#14213D] cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Tender Discovery</span>
        </button>

        <PageHeader
          kicker={`${tender.externalId} · ${tender.portalName} · ${tender.state}`}
          title={tender.title}
          description={tender.summary}
          actions={
            <>
              <button
                type="button"
                onClick={() => toggleSaveTender(tender.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border cursor-pointer whitespace-nowrap nx-btn ${
                  saved ? 'bg-[#14213D] text-white border-[#14213D]' : 'bg-white text-[#14213D] border-[#E3EAE6] hover:bg-slate-50'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{saved ? 'Saved in Pipeline' : 'Save Tender'}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate(`/business/eligibility?tender=${tender.id}`)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E3EAE6] bg-white text-[#14213D] text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap nx-btn"
              >
                <Scale className="w-3.5 h-3.5" />
                <span>Check Eligibility</span>
              </button>
              <a
                href={tender.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F5C45] text-white text-xs font-medium hover:bg-[#0B4635] whitespace-nowrap"
              >
                <span>Open Official Portal</span>
              </a>
            </>
          }
        />

        <DataNoticeBar text="Official bid submission must be completed on the issuing authority's portal above. NEXUS AI does not submit government bids on your behalf." />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Tender Status</div>
            <div className="mt-2"><StatusLabel status={tender.status} /></div>
          </div>
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Estimated Value</div>
            <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#14213D]">{formatCrore(tender.estimatedValueCr, 1)}</div>
          </div>
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">EMD Required</div>
            <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#14213D]">₹{tender.emdLakhs.toLocaleString('en-IN')} L</div>
          </div>
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Tender Fee</div>
            <div className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#14213D]">{tender.tenderFeeInr === 0 ? 'Nil' : formatInr(tender.tenderFeeInr)}</div>
          </div>
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Closing Date</div>
            <div className="mt-1.5 text-base font-semibold font-mono tabular-nums text-[#14213D]">{formatDateShort(tender.closingAt)}</div>
            {tender.status !== 'awarded' && (
              <div className={`text-[11px] font-mono tabular-nums ${days <= 10 ? 'text-[#B91C1C]' : 'text-slate-500'}`}>
                {days > 0 ? `${days} days remaining` : 'Closed'}
              </div>
            )}
          </div>
        </div>

        {/* Linked Project & Pipeline Control */}
        <div className="bg-white border border-[#E3EAE6] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="text-sm">
            <span className="text-slate-500">Parent project: </span>
            {project ? (
              <button type="button" onClick={() => navigate(`/projects/${project.id}`)} className="font-medium text-[#0F5C45] hover:underline cursor-pointer">
                {project.name}
              </button>
            ) : (
              <span className="text-slate-700">Unlinked notice</span>
            )}
            <div className="text-xs text-slate-500 mt-1">
              Source document: <span className="font-mono">{tender.sourceDocumentTitle}</span> · Last checked: {tender.lastCheckedAt}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <label className="text-xs text-slate-500">Pipeline stage:</label>
            <select
              value={tenderPipeline[tender.id] || 'discovered'}
              onChange={(e) => setTenderPipelineStage(tender.id, e.target.value as PipelineStage)}
              className="h-8 px-2.5 text-xs font-medium bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg"
            >
              <option value="discovered">Discovered</option>
              <option value="reviewing">Reviewing</option>
              <option value="preparing">Preparing</option>
              <option value="submitted_externally">Submitted Externally</option>
              <option value="outcome">Outcome</option>
            </select>
          </div>
        </div>

        {tender.awardedVendorName && (
          <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
            <h2 className="text-sm font-semibold text-[#0F5C45]">Award Notice (Confirmed Separate from Tender Publication)</h2>
            <p className="mt-1 text-sm text-[#14213D]">
              Awarded to <span className="font-semibold">{tender.awardedVendorName}</span> · Value{' '}
              <span className="font-mono tabular-nums font-medium">{formatCrore(tender.awardedValueCr)}</span> · Date{' '}
              <span className="font-mono tabular-nums">{formatDateShort(tender.awardedAt || '')}</span>
            </p>
          </section>
        )}

        {/* BOQ Table */}
        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-semibold text-[#14213D]">Bill of Quantities (BOQ) Excerpt</h2>
              <p className="text-xs text-slate-500">Quantities shown only where stated in source schedule, with page citations.</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/business/document-assistant')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5C45] hover:underline cursor-pointer"
            >
              <FileSearch className="w-3.5 h-3.5" />
              <span>Ask Document Assistant</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E3EAE6] text-left text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">BOQ Code</th>
                  <th className="py-2.5 pr-4">Description</th>
                  <th className="py-2.5 pr-4">Material Category</th>
                  <th className="py-2.5 pr-4 text-right">Quantity</th>
                  <th className="py-2.5 pr-4 text-right">Est. Rate</th>
                  <th className="py-2.5 text-right">Citation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE6]">
                {tender.items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600">{item.boqCode}</td>
                    <td className="py-3 pr-4 font-medium text-[#14213D]">{item.description}</td>
                    <td className="py-3 pr-4 text-xs text-slate-600">{item.materialCategory}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {item.quantity !== null ? `${item.quantity.toLocaleString('en-IN')} ${item.unit}` : 'Not stated'}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatInr(item.estimatedRateInr)}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-xs text-slate-500">
                      p. {item.pageNo}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Key Clauses & Corrigenda */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 bg-white border border-[#E3EAE6] rounded-xl p-5">
            <h2 className="text-base font-semibold text-[#14213D] mb-3">Extracted Tender Clauses</h2>
            <div className="divide-y divide-[#E3EAE6]">
              {tender.clauses.map((cl) => (
                <div key={cl.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#14213D]">
                      Clause {cl.clauseNo} — {cl.title}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500">p. {cl.pageNo}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{cl.clauseText}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-5 bg-white border border-[#E3EAE6] rounded-xl p-5">
            <h2 className="text-base font-semibold text-[#14213D] mb-3">Corrigenda & Amendments</h2>
            {tender.corrigenda.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No corrigenda recorded as of {tender.lastCheckedAt}. Always verify directly on the official portal before submission.</p>
            ) : (
              <div className="divide-y divide-[#E3EAE6]">
                {tender.corrigenda.map((cor) => (
                  <div key={cor.id} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#14213D]">{cor.title}</span>
                      <span className="text-xs font-mono tabular-nums text-slate-500">{formatDateShort(cor.date)}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{cor.changeSummary}</p>
                    <div className="mt-2">
                      <ExternalPortalLink href={cor.sourceUrl} label="Verify corrigendum" className="text-xs" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Procurement · Tender Discovery"
        title="Government Tenders & Official Apply Links"
        description="Search public notices across CPPP, GeM, and state portals. Open official links directly on the issuing authority portal to submit bids."
      />

      <AiScanBanner
        matchedCount={filtered.length}
        totalCount={tenders.length}
        activeCorrigendaCount={activeCorrigendaCount}
        scanning={aiScanning}
        onToggleScan={() => setAiScanning((prev) => !prev)}
      />

      <div className="bg-white border border-[#E3EAE6] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-3 nx-card">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by tender ID, keyword, authority, or category..."
            className="w-full h-9 pl-9 pr-3 text-sm bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg focus:outline-none focus:bg-white focus:border-[#0F5C45]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'open', 'corrigendum', 'awarded'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusTab(tab)}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap nx-btn ${
                  statusTab === tab ? 'bg-white text-[#14213D] shadow-sm' : 'text-slate-600 hover:text-[#14213D]'
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>
          <select
            aria-label="Filter tender state"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="h-9 px-3 text-xs font-medium bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg"
          >
            {states.map((s) => (
              <option key={s} value={s}>{s === 'All' ? 'All States' : s}</option>
            ))}
          </select>
          <select
            aria-label="Sort tenders"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'deadline' | 'value')}
            className="h-9 px-3 text-xs font-medium bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg"
          >
            <option value="deadline">Sort: Closing Soon</option>
            <option value="value">Sort: Highest Value</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No tenders match your search"
          description="Clear filters to see all available sample tender notices."
          actionLabel="Reset filters"
          onAction={() => {
            setQuery('');
            setStatusTab('all');
            setStateFilter('All');
          }}
        />
      ) : (
        <div key={`${statusTab}-${stateFilter}-${sortBy}`} className="bg-white border border-[#E3EAE6] rounded-xl overflow-hidden nx-page-enter">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-[#E3EAE6] text-left text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Tender Notice</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Est. Value</th>
                  <th className="py-3 px-4">Closing Date</th>
                  <th className="py-3 px-4">Official Portal</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE6]">
                {filtered.map((t) => {
                  const saved = savedTenderIds.includes(t.id);
                  const days = daysUntil(t.closingAt);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 max-w-md">
                        <button
                          type="button"
                          onClick={() => navigate(`/tenders/${t.id}`)}
                          className="font-medium text-[#14213D] hover:text-[#0F5C45] text-left cursor-pointer"
                        >
                          {t.title}
                        </button>
                        <div className="text-xs text-slate-500 mt-0.5">
                          <span className="font-mono">{t.externalId}</span> · {t.state} · {t.category}
                        </div>
                      </td>
                      <td className="py-3.5 px-4"><StatusLabel status={t.status} /></td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-[#14213D] whitespace-nowrap">
                        {formatCrore(t.estimatedValueCr, 1)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="text-xs font-mono tabular-nums text-[#14213D]">{formatDateShort(t.closingAt)}</div>
                        {t.status !== 'awarded' && (
                          <div className={`text-[11px] font-mono tabular-nums ${days <= 10 ? 'text-[#B91C1C]' : 'text-slate-500'}`}>
                            {days > 0 ? `${days}d left` : 'Closed'}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <ExternalPortalLink href={t.officialUrl} label={t.portalName.split(' (')[0]} className="text-xs" />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleSaveTender(t.id)}
                          className={`text-xs font-medium cursor-pointer mr-3 ${saved ? 'text-[#0F5C45]' : 'text-[#0F5C45] hover:underline'}`}
                        >
                          {saved ? 'Saved' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/tenders/${t.id}`)}
                          className="text-xs font-medium text-[#14213D] hover:text-[#0F5C45] cursor-pointer"
                        >
                          Details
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
