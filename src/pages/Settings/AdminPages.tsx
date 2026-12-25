import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { NATIONAL_SOURCES, STATE_SOURCES } from '../../data/sourcesRegistry';
import { useNexus } from '../../context/NexusContext';
import { formatDateShort } from '../../utils/formatters';
import {
  DataNoticeBar,
  ExternalPortalLink,
  PageHeader,
  StatusLabel,
} from '../../components/common/Primitives';

export function SourcesAdminPage() {
  const [tab, setTab] = useState<'national' | 'states'>('national');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | 'State' | 'Union Territory'>('All');

  const filteredStates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STATE_SOURCES.filter((s) => {
      if (typeFilter !== 'All' && s.type !== typeFilter) return false;
      if (q && !(s.jurisdiction.toLowerCase().includes(q) || s.financeNote.toLowerCase().includes(q) || s.accessMethod.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });
  }, [query, typeFilter]);

  const filteredNational = useMemo(() => {
    const q = query.trim().toLowerCase();
    return NATIONAL_SOURCES.filter((s) => {
      if (q && !(s.name.toLowerCase().includes(q) || s.useInNexus.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });
  }, [query]);

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Admin · Official Source Registry"
        title="National & State Data Source Directory"
        description="Complete discovery registry of 17 national portals and all 28 States + 8 Union Territories. Confirm terms, licences, and rate limits before enabling automated connectors."
        actions={
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('national')}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                tab === 'national' ? 'bg-white text-[#14213D] shadow-sm' : 'text-slate-600'
              }`}
            >
              National Portals ({NATIONAL_SOURCES.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('states')}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                tab === 'states' ? 'bg-white text-[#14213D] shadow-sm' : 'text-slate-600'
              }`}
            >
              States & UTs ({STATE_SOURCES.length})
            </button>
          </div>
        }
      />

      <DataNoticeBar text="A public webpage does not automatically grant a free automated API. Do not claim complete state coverage until each adapter has been verified." />

      <div className="bg-white border border-[#E3EAE6] rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tab === 'national' ? 'Search national sources...' : 'Search state, UT, or portal type...'}
            className="w-full h-9 pl-9 pr-3 text-sm bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg focus:outline-none focus:bg-white focus:border-[#0F5C45]"
          />
        </div>
        {tab === 'states' && (
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'All' | 'State' | 'Union Territory')}
            className="h-9 px-3 text-xs font-medium bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg"
          >
            <option value="All">All Jurisdictions (36)</option>
            <option value="State">States Only (28)</option>
            <option value="Union Territory">Union Territories (8)</option>
          </select>
        )}
      </div>

      {tab === 'national' ? (
        <div className="bg-white border border-[#E3EAE6] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-[#E3EAE6] text-left text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Use in NEXUS AI</th>
                  <th className="py-3 px-4">Access / Licence</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Official Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE6]">
                {filteredNational.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#14213D]">{s.name}</div>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">Checked: {s.lastChecked}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 max-w-sm">
                      <div>{s.useInNexus}</div>
                      <div className="text-slate-500 mt-0.5">{s.integrationNote}</div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="text-[#14213D]">{s.accessMethod}</div>
                      <div className="mt-0.5"><StatusLabel status={s.licenceStatus} showIcon={false} /></div>
                    </td>
                    <td className="py-3 px-4"><StatusLabel status={s.connectorStatus} /></td>
                    <td className="py-3 px-4 text-right">
                      <ExternalPortalLink href={s.url} label="Visit portal" className="text-xs" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E3EAE6] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-[#E3EAE6] text-left text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Jurisdiction</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Access Method</th>
                  <th className="py-3 px-4">Coverage Note</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Portal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE6]">
                {filteredStates.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-medium text-[#14213D] whitespace-nowrap">{st.jurisdiction}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">{st.type}</td>
                    <td className="py-2.5 px-4 text-xs font-mono text-slate-700 whitespace-nowrap">{st.accessMethod}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{st.financeNote}</td>
                    <td className="py-2.5 px-4"><StatusLabel status={st.status} /></td>
                    <td className="py-2.5 px-4 text-right">
                      <ExternalPortalLink href={st.eprocUrl} label="Open e-Proc" className="text-xs" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function ReviewQueueAdminPage() {
  const { reviewQueue, decideReviewItem } = useNexus();

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Admin · Human-in-the-Loop Governance"
        title="Entity Match & Extraction Review Queue"
        description="Low-confidence entity matches, OCR checks, and supplier verifications land here before becoming confirmed records. Decisions propagate immediately to the Impact Graph and Supplier Directory."
      />

      <div className="space-y-4">
        {reviewQueue.map((item) => (
          <article key={item.id} className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div>
                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2">
                  <span>{item.type.replace(/_/g, ' ')}</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">Confidence {(item.confidence * 100).toFixed(0)}%</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">{item.submittedAt}</span>
                </div>
                <h2 className="text-base font-semibold text-[#14213D] mt-1">{item.title}</h2>
                <div className="text-xs font-mono text-slate-600 mt-1">{item.proposedLink}</div>
              </div>
              <StatusLabel status={item.status} />
            </div>

            <p className="text-sm text-slate-700">{item.rationale}</p>

            <div className="p-3 bg-slate-50 border border-[#E3EAE6] rounded-lg text-xs text-slate-700 space-y-1">
              <div className="font-medium text-[#14213D]">Evidence Excerpt ({item.evidence.documentTitle} · p.{item.evidence.pageNo ?? '—'})</div>
              <p>"{item.evidence.excerpt}"</p>
              <div className="flex flex-wrap items-center justify-between pt-1">
                <span className="font-mono text-slate-500">Published {formatDateShort(item.evidence.publishedAt)}</span>
                <ExternalPortalLink href={item.evidence.sourceUrl} label={item.evidence.sourceName} className="text-xs" />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => decideReviewItem(item.id, 'needs_review')}
                className="px-3 py-1.5 rounded-lg border border-[#E3EAE6] text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Request Re-review
              </button>
              <button
                type="button"
                onClick={() => decideReviewItem(item.id, 'rejected')}
                className="px-3 py-1.5 rounded-lg border border-red-200 text-xs font-medium text-[#B91C1C] hover:bg-red-50 cursor-pointer"
              >
                Reject Match
              </button>
              <button
                type="button"
                onClick={() => decideReviewItem(item.id, 'approved')}
                className="px-3.5 py-1.5 rounded-lg bg-[#0F5C45] text-white text-xs font-medium hover:bg-teal-800 cursor-pointer"
              >
                Approve & Confirm
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function AuditTrailAdminPage() {
  const { auditLogs } = useNexus();

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Admin · Security & Compliance"
        title="Append-Only Audit Trail"
        description="Chronological record of workspace actions, review decisions, AI document extractions, RFQ submissions, and watchlist updates."
      />

      <div className="bg-white border border-[#E3EAE6] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-[#E3EAE6] text-left text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Entity</th>
                <th className="py-3 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EAE6] text-xs">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">{log.timestamp}</td>
                  <td className="py-3 px-4 capitalize text-slate-700 whitespace-nowrap">{log.role}</td>
                  <td className="py-3 px-4 font-mono font-medium text-[#14213D] whitespace-nowrap">{log.action}</td>
                  <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">{log.entity}:{log.entityId}</td>
                  <td className="py-3 px-4 text-slate-700">{log.metadata}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
