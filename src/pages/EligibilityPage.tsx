import React, { useMemo, useState } from 'react';
import { Download, Loader2, Sparkles } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import { exportToCsv, formatCrore } from '../utils/formatters';
import {
  DataNoticeBar,
  ExternalPortalLink,
  PageHeader,
  StatusLabel,
} from '../components/ui/Primitives';

interface ClauseCheckResult {
  clauseId: string;
  clauseNo: string;
  title: string;
  clauseText: string;
  pageNo: number;
  outcome: 'matched' | 'not_matched' | 'missing_evidence' | 'manual_review';
  reason: string;
}

export function EligibilityPage({ initialTenderId }: { initialTenderId?: string }) {
  const { tenders, businessProfile, updateBusinessProfile, logAction, notify } = useNexus();

  const [selectedTenderId, setSelectedTenderId] = useState<string>(
    initialTenderId && tenders.some((t) => t.id === initialTenderId)
      ? initialTenderId
      : tenders[0].id
  );
  const [certInput, setCertInput] = useState(businessProfile.certifications.join(', '));
  const [catInput, setCatInput] = useState(businessProfile.serviceCategories.join(', '));
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const tender = tenders.find((t) => t.id === selectedTenderId) || tenders[0];

  const results: ClauseCheckResult[] = useMemo(() => {
    return tender.clauses.map((cl) => {
      if (cl.requiredMinTurnoverCr !== undefined) {
        const ok = businessProfile.turnoverCr >= cl.requiredMinTurnoverCr;
        return {
          clauseId: cl.id,
          clauseNo: cl.clauseNo,
          title: cl.title,
          clauseText: cl.clauseText,
          pageNo: cl.pageNo,
          outcome: ok ? 'matched' : 'not_matched',
          reason: ok
            ? `Declared turnover (${formatCrore(businessProfile.turnoverCr)}) meets threshold (${formatCrore(cl.requiredMinTurnoverCr)}). Attach CA-certified balance sheets.`
            : `Declared turnover (${formatCrore(businessProfile.turnoverCr)}) is below required ${formatCrore(cl.requiredMinTurnoverCr)}. Consider JV/consortium if permitted.`,
        };
      }
      if (cl.requiredYearsExperience !== undefined) {
        const ok = businessProfile.yearsExperience >= cl.requiredYearsExperience;
        return {
          clauseId: cl.id,
          clauseNo: cl.clauseNo,
          title: cl.title,
          clauseText: cl.clauseText,
          pageNo: cl.pageNo,
          outcome: ok ? 'matched' : 'not_matched',
          reason: ok
            ? `Declared ${businessProfile.yearsExperience} yrs meets minimum ${cl.requiredYearsExperience} yrs. Verify completion certificate value requirements manually.`
            : `Declared ${businessProfile.yearsExperience} yrs is below required ${cl.requiredYearsExperience} yrs.`,
        };
      }
      if (cl.requiredCertification) {
        const hasCert = businessProfile.certifications.some((c) =>
          c.toLowerCase().includes(cl.requiredCertification!.toLowerCase())
        );
        return {
          clauseId: cl.id,
          clauseNo: cl.clauseNo,
          title: cl.title,
          clauseText: cl.clauseText,
          pageNo: cl.pageNo,
          outcome: hasCert ? 'matched' : 'missing_evidence',
          reason: hasCert
            ? `${cl.requiredCertification} declared in profile; upload valid certificate copy before portal filing.`
            : `${cl.requiredCertification} not listed in your business profile. Upload evidence or verify exemption clauses.`,
        };
      }
      if (cl.requiresGstCin) {
        const ok = businessProfile.gstRegistered && businessProfile.cinOrMsme.trim().length > 0;
        return {
          clauseId: cl.id,
          clauseNo: cl.clauseNo,
          title: cl.title,
          clauseText: cl.clauseText,
          pageNo: cl.pageNo,
          outcome: ok ? 'matched' : 'missing_evidence',
          reason: ok
            ? 'GST & registration ID declared in profile (optional field provided).'
            : 'Provide GST/CIN/MSME Udyam evidence if required by notice.',
        };
      }
      return {
        clauseId: cl.id,
        clauseNo: cl.clauseNo,
        title: cl.title,
        clauseText: cl.clauseText,
        pageNo: cl.pageNo,
        outcome: 'manual_review',
        reason: 'Financial instrument / exemption clause requires human verification against official tender annexures.',
      };
    });
  }, [tender, businessProfile]);

  const counts = useMemo(() => ({
    matched: results.filter((r) => r.outcome === 'matched').length,
    not_matched: results.filter((r) => r.outcome === 'not_matched').length,
    missing_evidence: results.filter((r) => r.outcome === 'missing_evidence').length,
    manual_review: results.filter((r) => r.outcome === 'manual_review').length,
  }), [results]);

  const handleSaveProfile = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    updateBusinessProfile({
      legalName: String(form.get('legalName') || businessProfile.legalName),
      businessType: String(form.get('businessType') || businessProfile.businessType),
      state: String(form.get('state') || businessProfile.state),
      turnoverCr: Number(form.get('turnoverCr') || 0),
      yearsExperience: Number(form.get('yearsExperience') || 0),
      cinOrMsme: String(form.get('cinOrMsme') || ''),
      gstRegistered: form.get('gstRegistered') === 'on',
      serviceCategories: catInput.split(',').map((s) => s.trim()).filter(Boolean),
      certifications: certInput.split(',').map((s) => s.trim()).filter(Boolean),
      materialsOffered: businessProfile.materialsOffered,
    });
  };

  const handleExportChecklist = () => {
    exportToCsv(
      `eligibility-checklist-${tender.externalId}.csv`,
      ['Clause', 'Requirement', 'Page', 'Outcome', 'Finding', 'Source Document'],
      results.map((r) => [r.clauseNo, r.title, `p. ${r.pageNo}`, r.outcome, r.reason, tender.sourceDocumentTitle])
    );
    logAction('ELIGIBILITY_EXPORTED', 'tender', tender.id, `Exported ${results.length} clause checks`);
    notify('Checklist CSV downloaded');
  };

  const handleAiNarrative = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const resp = await fetch('/api/v1/eligibility/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenderTitle: tender.title,
          authority: tender.authority,
          profile: businessProfile,
          clauseResults: results,
        }),
      });
      const rawText = await resp.text();
      let json: { summary?: string; error?: string } = {};
      try {
        json = JSON.parse(rawText);
      } catch {
        setAiError(`Review service returned an unexpected response (HTTP ${resp.status}). Please retry.`);
        return;
      }
      if (!resp.ok || !json.summary) {
        setAiError(json.error || `Could not generate AI readiness note (HTTP ${resp.status}).`);
      } else {
        setAiSummary(json.summary);
        logAction('ELIGIBILITY_AI_REVIEW', 'tender', tender.id, 'Generated AI bid-readiness note');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection failed.';
      setAiError(`Unable to reach review endpoint (${msg}).`);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Business Tools · Eligibility Checker"
        title="Clause-by-Clause Eligibility Comparison"
        description="Compare your declared business profile against extracted tender clauses. Results highlight gaps and missing documents with exact page citations."
        actions={
          <button
            type="button"
            onClick={handleExportChecklist}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F5C45] text-white text-xs font-medium hover:bg-[#0B4635] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Checklist CSV</span>
          </button>
        }
      />

      <DataNoticeBar text="This checker does not promise qualification. Final eligibility is determined solely by the procuring authority and complete tender terms." />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Editable Business Profile */}
        <form onSubmit={handleSaveProfile} className="lg:col-span-4 bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-3.5">
          <h2 className="text-base font-semibold text-[#14213D]">Your Business Profile</h2>
          <p className="text-xs text-slate-500">Registration IDs are optional; stored locally in your browser.</p>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Legal Name</label>
            <input name="legalName" defaultValue={businessProfile.legalName} className="w-full h-9 px-3 text-sm border border-[#E3EAE6] rounded-lg bg-[#F5F7F6] focus:bg-white focus:border-[#0F5C45] focus:outline-none" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Business Type</label>
            <input name="businessType" defaultValue={businessProfile.businessType} className="w-full h-9 px-3 text-sm border border-[#E3EAE6] rounded-lg bg-[#F5F7F6] focus:bg-white focus:border-[#0F5C45] focus:outline-none" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Operating State</label>
              <input name="state" defaultValue={businessProfile.state} className="w-full h-9 px-3 text-sm border border-[#E3EAE6] rounded-lg bg-[#F5F7F6] focus:bg-white focus:border-[#0F5C45] focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Experience (yrs)</label>
              <input name="yearsExperience" type="number" min={0} defaultValue={businessProfile.yearsExperience} className="w-full h-9 px-3 text-sm font-mono tabular-nums border border-[#E3EAE6] rounded-lg bg-[#F5F7F6] focus:bg-white focus:border-[#0F5C45] focus:outline-none" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Avg Annual Turnover (₹ Crore)</label>
            <input name="turnoverCr" type="number" min={0} step="0.5" defaultValue={businessProfile.turnoverCr} className="w-full h-9 px-3 text-sm font-mono tabular-nums border border-[#E3EAE6] rounded-lg bg-[#F5F7F6] focus:bg-white focus:border-[#0F5C45] focus:outline-none" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Service Categories (comma-separated)</label>
            <input value={catInput} onChange={(e) => setCatInput(e.target.value)} className="w-full h-9 px-3 text-xs border border-[#E3EAE6] rounded-lg bg-[#F5F7F6] focus:bg-white focus:border-[#0F5C45] focus:outline-none" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Certifications (e.g., ISO 9001, RDSO Approved, BIS Certified)</label>
            <input value={certInput} onChange={(e) => setCertInput(e.target.value)} className="w-full h-9 px-3 text-xs border border-[#E3EAE6] rounded-lg bg-[#F5F7F6] focus:bg-white focus:border-[#0F5C45] focus:outline-none" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Optional CIN / Udyam ID</label>
            <input name="cinOrMsme" defaultValue={businessProfile.cinOrMsme} className="w-full h-9 px-3 text-xs font-mono border border-[#E3EAE6] rounded-lg bg-[#F5F7F6] focus:bg-white focus:border-[#0F5C45] focus:outline-none" />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 pt-1">
            <input name="gstRegistered" type="checkbox" defaultChecked={businessProfile.gstRegistered} className="rounded border-slate-300" />
            <span>Valid GST Registration available</span>
          </label>
          <button
            type="submit"
            className="w-full py-2 px-4 rounded-lg bg-[#14213D] text-white text-xs font-medium hover:bg-[#0B4635] cursor-pointer"
          >
            Update Profile & Recalculate
          </button>
        </form>

        {/* Clause Comparison Matrix */}
        <section className="lg:col-span-8 space-y-4">
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="min-w-0 flex-1">
                <label className="block text-xs font-medium text-slate-500 mb-1">Select Tender to Evaluate</label>
                <select
                  value={selectedTenderId}
                  onChange={(e) => {
                    setSelectedTenderId(e.target.value);
                    setAiSummary(null);
                  }}
                  className="w-full h-9 px-3 text-sm font-medium bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg"
                >
                  {tenders.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.externalId} — {t.title.slice(0, 65)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:pt-5 shrink-0">
                <ExternalPortalLink href={tender.officialUrl} label="Official portal" className="text-xs" />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-center">
              <div className="p-2.5 bg-slate-50 rounded-lg">
                <div className="text-lg font-semibold font-mono tabular-nums text-[#0F5C45]">{counts.matched}</div>
                <div className="text-[11px] text-slate-600">Matched</div>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg">
                <div className="text-lg font-semibold font-mono tabular-nums text-[#B45309]">{counts.missing_evidence}</div>
                <div className="text-[11px] text-slate-600">Missing Evidence</div>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg">
                <div className="text-lg font-semibold font-mono tabular-nums text-[#B45309]">{counts.manual_review}</div>
                <div className="text-[11px] text-slate-600">Manual Review</div>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg">
                <div className="text-lg font-semibold font-mono tabular-nums text-[#B91C1C]">{counts.not_matched}</div>
                <div className="text-[11px] text-slate-600">Not Matched</div>
              </div>
            </div>

            <div className="divide-y divide-[#E3EAE6]">
              {results.map((r) => (
                <div key={r.clauseId} className="py-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="text-sm font-semibold text-[#14213D]">
                        Clause {r.clauseNo} — {r.title}
                      </span>
                      <span className="ml-2 text-xs font-mono text-slate-500">
                        {tender.sourceDocumentTitle} · p. {r.pageNo}
                      </span>
                    </div>
                    <StatusLabel status={r.outcome} />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 italic">"{r.clauseText}"</p>
                  <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">{r.reason}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Optional AI Bid-Readiness Summary */}
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#14213D]">AI Bid-Readiness Action Plan</h3>
                <p className="text-xs text-slate-500">Generates prioritized document preparation steps based strictly on the clause matrix above.</p>
              </div>
              <button
                type="button"
                disabled={aiLoading}
                onClick={handleAiNarrative}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14213D] text-white text-xs font-medium hover:bg-[#0B4635] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{aiLoading ? 'Generating...' : 'Generate Action Plan'}</span>
              </button>
            </div>
            {aiError && (
              <p className="mt-3 text-xs text-[#B91C1C]">{aiError}</p>
            )}
            {aiSummary && (
              <div className="mt-4 pt-3 border-t border-slate-100 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                {aiSummary}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
