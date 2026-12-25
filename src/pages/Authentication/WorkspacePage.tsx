import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Bookmark,
  Building2,
  CheckCircle2,
  Download,
  FileText,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { apiFetch, useAuth } from '../../context/AuthContext';
import { apiUrl } from '../../services/apiClient';
import { useNexus } from '../../context/NexusContext';
import { PageHeader } from '../../components/common/Primitives';

interface WorkspaceData {
  savedProjectIds: string[];
  savedTenderIds: string[];
  followedCompanyIds: string[];
  savedMaterialIds: string[];
  stockWatchlists: Array<{ symbol: string; note: string; addedAt: string }>;
  tenderAlerts: Array<{ id: string; title: string; keyword: string; channel: 'in_app' | 'email_digest'; enabled: boolean; createdAt: string }>;
  savedReports: Array<{ id: string; title: string; category: string; summary: string; createdAt: string }>;
  savedResearch: Array<{ id: string; symbol: string; title: string; notes: string; createdAt: string }>;
}

interface DocRecord {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sha256Hash: string;
  scanStatus: 'clean' | 'flagged' | 'quarantined';
  scanDetail: string;
  uploadedAt: string;
}

const EMPTY_WS: WorkspaceData = {
  savedProjectIds: [],
  savedTenderIds: [],
  followedCompanyIds: [],
  savedMaterialIds: [],
  stockWatchlists: [],
  tenderAlerts: [],
  savedReports: [],
  savedResearch: [],
};

export function WorkspacePage() {
  const { user } = useAuth();
  const { tenders, companies, navigate, notify } = useNexus();

  const [ws, setWs] = useState<WorkspaceData>(EMPTY_WS);
  const [docs, setDocs] = useState<DocRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [newWatchSym, setNewWatchSym] = useState('');
  const [newWatchNote, setNewWatchNote] = useState('');
  const [newAlertTitle, setNewAlertTitle] = useState('');
  const [newAlertKw, setNewAlertKw] = useState('');
  const [newReportTitle, setNewReportTitle] = useState('');
  const [newReportSummary, setNewReportSummary] = useState('');
  const [newResSym, setNewResSym] = useState('RELIANCE');
  const [newResTitle, setNewResTitle] = useState('');
  const [newResNotes, setNewResNotes] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [wRes, dRes] = await Promise.all([
        apiFetch('/api/workspace'),
        apiFetch('/api/workspace/documents'),
      ]);
      if (wRes.ok) {
        const wJson = (await wRes.json()) as { workspace: WorkspaceData };
        setWs(wJson.workspace);
      }
      if (dRes.ok) {
        const dJson = (await dRes.json()) as { documents: DocRecord[] };
        setDocs(dJson.documents || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const saveWorkspace = async (next: WorkspaceData) => {
    setWs(next);
    const resp = await apiFetch('/api/workspace', {
      method: 'PUT',
      body: JSON.stringify(next),
    });
    if (!resp.ok) {
      setError('Could not save workspace change.');
      return;
    }
    notify('Private workspace updated');
  };

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (file.size > 5 * 1024 * 1024) {
      setError('File exceeds 5 MB upload limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const b64 = typeof reader.result === 'string' ? reader.result : '';
      const resp = await apiFetch('/api/workspace/documents', {
        method: 'POST',
        body: JSON.stringify({ fileName: file.name, fileBase64: b64 }),
      });
      const data = (await resp.json()) as { document?: DocRecord; error?: string };
      if (!resp.ok || !data.document) {
        setError(data.error || 'Upload blocked by validation/malware scan.');
        return;
      }
      setDocs((prev) => [data.document!, ...prev]);
      notify(`Uploaded ${data.document.originalName} (${data.document.scanStatus})`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDeleteDoc = async (id: string) => {
    const resp = await apiFetch(`/api/workspace/documents/${id}`, { method: 'DELETE' });
    if (resp.ok) setDocs((prev) => prev.filter((d) => d.id !== id));
  };

  if (loading) {
    return <div className="bg-white border border-[#E3EAE6] rounded-xl p-8 text-center text-sm text-slate-500">Loading your private workspace…</div>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={`Private Workspace · ${user?.fullName || ''}`}
        title="My Personal Workspace"
        description="Isolated per-user storage backed by server-verified ownership checks. Other users cannot access your documents, alerts, watchlists, or research notes."
      />

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* Saved Tenders & Followed Companies */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#14213D] flex items-center gap-2"><Bookmark className="w-4 h-4 text-[#0F5C45]" /> Saved Tenders</h2>
            <select
              aria-label="Add tender to workspace"
              value=""
              onChange={(e) => {
                const id = e.target.value;
                if (id && !ws.savedTenderIds.includes(id)) void saveWorkspace({ ...ws, savedTenderIds: [id, ...ws.savedTenderIds] });
              }}
              className="h-8 px-2 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg max-w-[180px]"
            >
              <option value="">+ Save tender…</option>
              {tenders.map((t) => <option key={t.id} value={t.id}>{t.externalId} — {t.state}</option>)}
            </select>
          </div>
          {ws.savedTenderIds.length === 0 ? (
            <p className="text-slate-500">No saved tenders yet.</p>
          ) : (
            <ul className="divide-y divide-[#E3EAE6]">
              {ws.savedTenderIds.map((id) => {
                const t = tenders.find((x) => x.id === id);
                return (
                  <li key={id} className="py-2 flex items-center justify-between gap-2">
                    <button type="button" onClick={() => navigate(`/tenders/${id}`)} className="text-left font-medium text-[#0F5C45] hover:underline truncate cursor-pointer">
                      {t ? `${t.externalId}: ${t.title}` : id}
                    </button>
                    <button type="button" onClick={() => void saveWorkspace({ ...ws, savedTenderIds: ws.savedTenderIds.filter((x) => x !== id) })} className="text-slate-400 hover:text-[#B91C1C] cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#14213D] flex items-center gap-2"><Building2 className="w-4 h-4 text-[#0F5C45]" /> Followed Companies</h2>
            <select
              aria-label="Follow company"
              value=""
              onChange={(e) => {
                const id = e.target.value;
                if (id && !ws.followedCompanyIds.includes(id)) void saveWorkspace({ ...ws, followedCompanyIds: [id, ...ws.followedCompanyIds] });
              }}
              className="h-8 px-2 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg max-w-[180px]"
            >
              <option value="">+ Follow company…</option>
              {companies.map((c) => <option key={c.id} value={c.id}>{c.nseSymbol} — {c.name}</option>)}
            </select>
          </div>
          {ws.followedCompanyIds.length === 0 ? (
            <p className="text-slate-500">No followed companies yet.</p>
          ) : (
            <ul className="divide-y divide-[#E3EAE6]">
              {ws.followedCompanyIds.map((id) => {
                const c = companies.find((x) => x.id === id);
                return (
                  <li key={id} className="py-2 flex items-center justify-between gap-2">
                    <button type="button" onClick={() => navigate(`/companies/${id}`)} className="text-left font-medium text-[#0F5C45] hover:underline truncate cursor-pointer">
                      {c ? `${c.nseSymbol} — ${c.name}` : id}
                    </button>
                    <button type="button" onClick={() => void saveWorkspace({ ...ws, followedCompanyIds: ws.followedCompanyIds.filter((x) => x !== id) })} className="text-slate-400 hover:text-[#B91C1C] cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Private Documents with Magic-Byte & Heuristic Malware Scan */}
      <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#14213D] flex items-center gap-2"><FileText className="w-4 h-4 text-[#14213D]" /> Uploaded Private Documents</h2>
            <p className="text-slate-500">Allowed: .pdf, .txt, .md, .csv (max 5 MB). Validated via magic bytes &amp; heuristic malware scan (recommend ClamAV for full AV scanning in production).</p>
          </div>
          <label className="h-9 px-3.5 rounded-lg bg-[#0F5C45] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#0B4635]">
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Document</span>
            <input type="file" accept=".pdf,.txt,.md,.csv" onChange={handleUploadDoc} className="hidden" />
          </label>
        </div>

        {docs.length === 0 ? (
          <p className="text-slate-500">No private documents uploaded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-[#E3EAE6] text-left text-slate-500">
                  <th className="py-2 px-3">File Name</th>
                  <th className="py-2 px-3">Size</th>
                  <th className="py-2 px-3">Scan Status</th>
                  <th className="py-2 px-3">SHA-256</th>
                  <th className="py-2 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE6]">
                {docs.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2.5 px-3 font-medium text-[#14213D]">{d.originalName}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">{(d.sizeBytes / 1024).toFixed(1)} KB</td>
                    <td className="py-2.5 px-3">
                      <span className={`inline-flex items-center gap-1 font-semibold ${d.scanStatus === 'clean' ? 'text-[#0F5C45]' : 'text-[#B45309]'}`}>
                        {d.scanStatus === 'clean' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                        {d.scanStatus}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{d.sha256Hash.slice(0, 12)}…</td>
                    <td className="py-2.5 px-3 text-right space-x-2 whitespace-nowrap">
                      <a href={apiUrl(`/api/workspace/documents/${d.id}/download`)} className="inline-flex items-center gap-1 text-[#0F5C45] font-medium hover:underline">
                        <Download className="w-3.5 h-3.5" /> Download
                      </a>
                      <button type="button" onClick={() => handleDeleteDoc(d.id)} className="text-slate-400 hover:text-[#B91C1C] cursor-pointer"><Trash2 className="w-3.5 h-3.5 inline" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Stock Watchlists & Tender Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-3 text-xs">
          <h2 className="text-base font-semibold text-[#14213D] flex items-center gap-2"><TrendingUp className="w-4 h-4 text-[#0F5C45]" /> Stock Watchlist</h2>
          <div className="flex flex-col sm:flex-row gap-2">
            <input value={newWatchSym} onChange={(e) => setNewWatchSym(e.target.value.toUpperCase())} placeholder="Symbol (e.g. LT)" className="h-9 px-3 font-mono uppercase bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg sm:w-36" />
            <input value={newWatchNote} onChange={(e) => setNewWatchNote(e.target.value)} placeholder="Thesis / trigger note" className="h-9 px-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg flex-1" />
            <button
              type="button"
              onClick={() => {
                if (!newWatchSym.trim()) return;
                void saveWorkspace({
                  ...ws,
                  stockWatchlists: [{ symbol: newWatchSym.trim(), note: newWatchNote.trim(), addedAt: new Date().toISOString().slice(0, 10) }, ...ws.stockWatchlists],
                });
                setNewWatchSym('');
                setNewWatchNote('');
              }}
              className="h-9 px-3 rounded-lg bg-[#14213D] text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
          <ul className="divide-y divide-[#E3EAE6]">
            {ws.stockWatchlists.map((w, idx) => (
              <li key={`${w.symbol}-${idx}`} className="py-2 flex items-center justify-between gap-2">
                <div><span className="font-mono font-semibold text-[#14213D]">{w.symbol}</span> <span className="text-slate-500">{w.note}</span></div>
                <button type="button" onClick={() => void saveWorkspace({ ...ws, stockWatchlists: ws.stockWatchlists.filter((_, i) => i !== idx) })} className="text-slate-400 hover:text-[#B91C1C] cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-3 text-xs">
          <h2 className="text-base font-semibold text-[#14213D] flex items-center gap-2"><Bell className="w-4 h-4 text-[#B45309]" /> Personal Tender Alerts</h2>
          <div className="flex flex-col sm:flex-row gap-2">
            <input value={newAlertTitle} onChange={(e) => setNewAlertTitle(e.target.value)} placeholder="Alert title" className="h-9 px-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg flex-1" />
            <input value={newAlertKw} onChange={(e) => setNewAlertKw(e.target.value)} placeholder="Keyword" className="h-9 px-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg sm:w-32" />
            <button
              type="button"
              onClick={() => {
                if (!newAlertTitle.trim()) return;
                void saveWorkspace({
                  ...ws,
                  tenderAlerts: [
                    { id: `ta_${Date.now()}`, title: newAlertTitle.trim(), keyword: newAlertKw.trim(), channel: 'in_app', enabled: true, createdAt: new Date().toISOString().slice(0, 10) },
                    ...ws.tenderAlerts,
                  ],
                });
                setNewAlertTitle('');
                setNewAlertKw('');
              }}
              className="h-9 px-3 rounded-lg bg-[#14213D] text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
          <ul className="divide-y divide-[#E3EAE6]">
            {ws.tenderAlerts.map((a) => (
              <li key={a.id} className="py-2 flex items-center justify-between gap-2">
                <div><span className="font-medium text-[#14213D]">{a.title}</span> <span className="text-slate-500 font-mono">[{a.keyword || 'any'}]</span></div>
                <button type="button" onClick={() => void saveWorkspace({ ...ws, tenderAlerts: ws.tenderAlerts.filter((x) => x.id !== a.id) })} className="text-slate-400 hover:text-[#B91C1C] cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Saved Reports & Saved Trading Research */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-3 text-xs">
          <h2 className="text-base font-semibold text-[#14213D] flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#0F5C45]" /> Saved Reports</h2>
          <input value={newReportTitle} onChange={(e) => setNewReportTitle(e.target.value)} placeholder="Report title" className="w-full h-9 px-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
          <textarea value={newReportSummary} onChange={(e) => setNewReportSummary(e.target.value)} rows={2} placeholder="Key findings or citation summary" className="w-full p-2.5 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
          <button
            type="button"
            onClick={() => {
              if (!newReportTitle.trim()) return;
              void saveWorkspace({
                ...ws,
                savedReports: [{ id: `rep_${Date.now()}`, title: newReportTitle.trim(), category: 'Research', summary: newReportSummary.trim(), createdAt: new Date().toISOString().slice(0, 10) }, ...ws.savedReports],
              });
              setNewReportTitle('');
              setNewReportSummary('');
            }}
            className="h-9 px-4 rounded-lg bg-[#0F5C45] text-white font-semibold cursor-pointer"
          >
            Save Report
          </button>
          <ul className="divide-y divide-[#E3EAE6]">
            {ws.savedReports.map((r) => (
              <li key={r.id} className="py-2 flex items-start justify-between gap-2">
                <div><div className="font-semibold text-[#14213D]">{r.title}</div><div className="text-slate-600">{r.summary}</div></div>
                <button type="button" onClick={() => void saveWorkspace({ ...ws, savedReports: ws.savedReports.filter((x) => x.id !== r.id) })} className="text-slate-400 hover:text-[#B91C1C] cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-3 text-xs">
          <h2 className="text-base font-semibold text-[#14213D] flex items-center gap-2"><Sparkles className="w-4 h-4 text-[#0F5C45]" /> Saved Trading Research</h2>
          <div className="flex gap-2">
            <input value={newResSym} onChange={(e) => setNewResSym(e.target.value.toUpperCase())} placeholder="Symbol" className="w-28 h-9 px-3 font-mono uppercase bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
            <input value={newResTitle} onChange={(e) => setNewResTitle(e.target.value)} placeholder="Setup title" className="flex-1 h-9 px-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
          </div>
          <textarea value={newResNotes} onChange={(e) => setNewResNotes(e.target.value)} rows={2} placeholder="Entry rationale, risks, and source links" className="w-full p-2.5 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
          <button
            type="button"
            onClick={() => {
              if (!newResTitle.trim()) return;
              void saveWorkspace({
                ...ws,
                savedResearch: [{ id: `res_${Date.now()}`, symbol: newResSym.trim(), title: newResTitle.trim(), notes: newResNotes.trim(), createdAt: new Date().toISOString().slice(0, 10) }, ...ws.savedResearch],
              });
              setNewResTitle('');
              setNewResNotes('');
            }}
            className="h-9 px-4 rounded-lg bg-[#0F5C45] text-white font-semibold cursor-pointer"
          >
            Save Research Note
          </button>
          <ul className="divide-y divide-[#E3EAE6]">
            {ws.savedResearch.map((r) => (
              <li key={r.id} className="py-2 flex items-start justify-between gap-2">
                <div><span className="font-mono font-semibold text-[#14213D]">{r.symbol}</span> · <span className="font-medium text-[#14213D]">{r.title}</span><div className="text-slate-600">{r.notes}</div></div>
                <button type="button" onClick={() => void saveWorkspace({ ...ws, savedResearch: ws.savedResearch.filter((x) => x.id !== r.id) })} className="text-slate-400 hover:text-[#B91C1C] cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
