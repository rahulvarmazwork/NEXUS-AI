import React, { useMemo } from 'react';
import { useNexus } from '../../context/NexusContext';
import { daysUntil, formatCrore, formatDateShort } from '../../utils/formatters';
import {
  DataNoticeBar,
  ExternalPortalLink,
  PageHeader,
  StatusLabel,
} from '../../components/common/Primitives';

export function OpportunitiesPage() {
  const {
    tenders,
    projects,
    businessProfile,
    savedTenderIds,
    dismissedTenderIds,
    toggleSaveTender,
    dismissTender,
    restoreDismissedTender,
    navigate,
  } = useNexus();

  const ranked = useMemo(() => {
    const active = tenders.filter(
      (t) => (t.status === 'open' || t.status === 'corrigendum') && !dismissedTenderIds.includes(t.id)
    );
    return active
      .map((t) => {
        const reasons: string[] = [];
        let score = 0;

        if (businessProfile.serviceCategories.some((cat) => t.category.toLowerCase().includes(cat.toLowerCase().split(' ')[0]))) {
          reasons.push(`Category matches your service line (${t.category})`);
          score += 3;
        }
        if (t.state.toLowerCase() === businessProfile.state.toLowerCase()) {
          reasons.push(`Located in your declared state (${t.state})`);
          score += 2;
        }
        const matOverlap = t.items.some((i) =>
          businessProfile.materialsOffered.some((m) => i.materialCategory.toLowerCase() === m.toLowerCase())
        );
        if (matOverlap) {
          reasons.push('BOQ includes material lines from your catalogue');
          score += 2;
        }
        const turnoverClause = t.clauses.find((c) => c.requiredMinTurnoverCr !== undefined);
        if (turnoverClause && businessProfile.turnoverCr >= (turnoverClause.requiredMinTurnoverCr || 0)) {
          reasons.push(`Declared turnover (${formatCrore(businessProfile.turnoverCr)}) meets Clause ${turnoverClause.clauseNo}`);
          score += 2;
        } else if (turnoverClause) {
          reasons.push(`Turnover gap vs Clause ${turnoverClause.clauseNo} (requires ${formatCrore(turnoverClause.requiredMinTurnoverCr)})`);
        }

        const prj = projects.find((p) => p.id === t.projectId);
        return { tender: t, project: prj, reasons, score };
      })
      .sort((a, b) => b.score - a.score);
  }, [tenders, projects, businessProfile, dismissedTenderIds]);

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Business Tools · Opportunity Finder"
        title="Matched Procurement Opportunities"
        description="Ranked transparently against your declared business profile, state, and material catalogue. Project stage and tender stage are shown separately."
        actions={
          <button
            type="button"
            onClick={() => navigate('/business/eligibility')}
            className="px-4 py-2 rounded-lg border border-[#E3EAE6] bg-white text-[#14213D] text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            Edit Business Profile
          </button>
        }
      />

      <DataNoticeBar text={`Matching against ${businessProfile.legalName} · ${businessProfile.state} · Turnover ${formatCrore(businessProfile.turnoverCr)} · ${businessProfile.yearsExperience} yrs experience.`} />

      <div className="space-y-4">
        {ranked.map(({ tender, project, reasons }) => {
          const saved = savedTenderIds.includes(tender.id);
          const days = daysUntil(tender.closingAt);
          return (
            <article key={tender.id} className="bg-white border border-[#E3EAE6] rounded-xl p-5">
              <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mb-1">
                    <span className="font-mono">{tender.externalId}</span>
                    <span>·</span>
                    <span>{tender.state}</span>
                    <span>·</span>
                    <span>Tender: <StatusLabel status={tender.status} showIcon={false} /></span>
                    {project && (
                      <>
                        <span>·</span>
                        <span>Project: <StatusLabel status={project.stage} showIcon={false} /></span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/tenders/${tender.id}`)}
                    className="text-base font-semibold text-[#14213D] hover:text-[#0F5C45] text-left cursor-pointer"
                  >
                    {tender.title}
                  </button>
                  <p className="mt-1 text-sm text-slate-600">{tender.summary}</p>

                  <div className="mt-3 pt-3 border-t border-slate-100">
                    <div className="text-xs font-medium text-slate-500 mb-1">Why this matched</div>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {reasons.length === 0 ? (
                        <li>General active tender outside primary declared categories.</li>
                      ) : (
                        reasons.map((r, i) => <li key={i}>• {r}</li>)
                      )}
                    </ul>
                  </div>
                </div>

                <div className="lg:w-56 shrink-0 flex flex-col gap-3 lg:text-right border-t lg:border-t-0 lg:border-l border-slate-100 pt-3 lg:pt-0 lg:pl-5">
                  <div>
                    <div className="text-xs text-slate-500">Estimated Value</div>
                    <div className="text-lg font-semibold font-mono tabular-nums text-[#14213D]">{formatCrore(tender.estimatedValueCr, 1)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Closes</div>
                    <div className={`text-xs font-mono tabular-nums font-medium ${days <= 10 ? 'text-[#B91C1C]' : 'text-[#14213D]'}`}>
                      {formatDateShort(tender.closingAt)} ({days}d left)
                    </div>
                  </div>
                  <div className="flex flex-wrap lg:justify-end gap-2 mt-1">
                    <button
                      type="button"
                      onClick={() => navigate(`/business/eligibility?tender=${tender.id}`)}
                      className="px-3 py-1.5 rounded-lg bg-[#0F5C45] text-white text-xs font-medium hover:bg-[#0B4635] cursor-pointer whitespace-nowrap"
                    >
                      Check Eligibility
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSaveTender(tender.id)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap ${
                        saved ? 'border-[#0F5C45] text-[#0F5C45] bg-teal-50/40' : 'border-[#E3EAE6] text-[#14213D] hover:bg-slate-50'
                      }`}
                    >
                      {saved ? 'Saved' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissTender(tender.id)}
                      className="px-2.5 py-1.5 text-xs text-slate-500 hover:text-[#B91C1C] cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                  <div className="lg:flex lg:justify-end">
                    <ExternalPortalLink href={tender.officialUrl} label="Official portal" className="text-xs" />
                  </div>
                </div>
              </div>
            </article>
          );
        })}

        {dismissedTenderIds.length > 0 && (
          <div className="text-xs text-slate-500 flex items-center justify-between pt-2">
            <span>{dismissedTenderIds.length} dismissed opportunity(ies).</span>
            <button
              type="button"
              onClick={() => dismissedTenderIds.forEach(restoreDismissedTender)}
              className="text-[#0F5C45] hover:underline cursor-pointer"
            >
              Restore dismissed
            </button>
          </div>
        )}
      </div>

      {/* Early-Stage Approved/Proposed Watch */}
      <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
        <h2 className="text-base font-semibold text-[#14213D]">Early-Stage Pipeline (Proposed / Approved — No Active Tender Yet)</h2>
        <p className="text-xs text-slate-500 mt-0.5 mb-3">Keep these distinct from open tenders. Follow to receive alerts when official NIT notices publish.</p>
        <div className="divide-y divide-[#E3EAE6]">
          {projects
            .filter((p) => p.stage === 'proposed' || p.stage === 'approved')
            .map((p) => (
              <div key={p.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <button type="button" onClick={() => navigate(`/projects/${p.id}`)} className="text-sm font-medium text-[#14213D] hover:text-[#0F5C45] text-left cursor-pointer">
                    {p.name}
                  </button>
                  <div className="text-xs text-slate-500 mt-0.5">{p.state} · {p.sector} · {formatCrore(p.revisedCostCr)}</div>
                </div>
                <StatusLabel status={p.stage} />
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}
