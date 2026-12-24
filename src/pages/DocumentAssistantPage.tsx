import React, { useRef, useState } from 'react';
import { FileText, Loader2, Send, Upload, AlertCircle, CheckSquare } from 'lucide-react';
import { SAMPLE_TENDER_DOCS } from '../data/mockDatabase';
import { useNexus } from '../context/NexusContext';
import { DataNoticeBar, ExternalPortalLink, PageHeader } from '../components/ui/Primitives';
import { ProcessingBar, TypingIndicator } from '../components/ui/MotionPrimitives';

interface ExtractedTenderData {
  tender_external_id?: string | null;
  title?: string | null;
  authority?: string | null;
  published_at?: string | null;
  closing_at?: string | null;
  bid_opening_at?: string | null;
  estimated_value?: string | null;
  emd?: string | null;
  tender_fee?: string | null;
  official_url?: string | null;
  summary: string;
  confidence: number;
  page_references: string[];
  unresolved_fields: string[];
  clauses: { clause_no: string; type: string; requirement: string; citation: string }[];
  items: { code?: string | null; description: string; quantity?: string | null; unit?: string | null; estimated_rate?: string | null; citation: string }[];
  submission_checklist: string[];
  clarification_questions: string[];
}

interface QaTurn {
  question: string;
  answer: string;
  foundInDocument: boolean;
  citations: { location: string; quote: string }[];
  caveat: string;
}

export function DocumentAssistantPage() {
  const { logAction, notify } = useNexus();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState(SAMPLE_TENDER_DOCS[0].name);
  const [documentText, setDocumentText] = useState(SAMPLE_TENDER_DOCS[0].text);
  const [pdfBase64, setPdfBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string | null>(null);

  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedTenderData | null>(null);

  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);
  const [qaHistory, setQaHistory] = useState<QaTurn[]>([]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setExtractError('File exceeds 10 MB upload limit.');
      return;
    }

    setExtractError(null);
    setExtracted(null);
    setQaHistory([]);
    setFileName(file.name);

    if (file.type === 'application/pdf') {
      const reader = new FileReader();
      reader.onload = () => {
        setPdfBase64(String(reader.result || ''));
        setMimeType('application/pdf');
        setDocumentText('');
        notify(`Loaded PDF: ${file.name}`);
      };
      reader.readAsDataURL(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        setDocumentText(String(reader.result || ''));
        setPdfBase64(null);
        setMimeType(null);
        notify(`Loaded text file: ${file.name}`);
      };
      reader.readAsText(file);
    }
  };

  const loadSampleDoc = (docId: string) => {
    const found = SAMPLE_TENDER_DOCS.find((d) => d.id === docId);
    if (!found) return;
    setFileName(found.name);
    setDocumentText(found.text);
    setPdfBase64(null);
    setMimeType(null);
    setExtracted(null);
    setQaHistory([]);
    setExtractError(null);
    setQaError(null);
  };

  const handleAnalyze = async () => {
    if (!documentText.trim() && !pdfBase64) {
      setExtractError('Load a sample tender, paste text, or upload a PDF first.');
      return;
    }
    setExtracting(true);
    setExtractError(null);
    try {
      const resp = await fetch('/api/v1/documents/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName,
          documentText: pdfBase64 ? undefined : documentText,
          pdfBase64: pdfBase64 || undefined,
          mimeType: mimeType || undefined,
        }),
      });
      const rawText = await resp.text();
      let json: { data?: ExtractedTenderData; error?: string } = {};
      try {
        json = JSON.parse(rawText);
      } catch {
        setExtractError(`Extraction service returned an unexpected response (HTTP ${resp.status}). Please retry.`);
        return;
      }
      if (!resp.ok || !json.data) {
        setExtractError(json.error || `Document analysis failed (HTTP ${resp.status}).`);
      } else {
        setExtracted(json.data);
        logAction('DOCUMENT_EXTRACTED', 'document', fileName, `Extracted ${json.data.clauses?.length || 0} clauses and ${json.data.items?.length || 0} BOQ items`);
        notify('Structured extraction complete');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection failed.';
      setExtractError(`Unable to reach extraction service (${msg}).`);
    } finally {
      setExtracting(false);
    }
  };

  const handleAsk = async (e?: React.FormEvent, presetQuestion?: string) => {
    if (e) e.preventDefault();
    const q = (presetQuestion ?? question).trim();
    if (!q) return;
    if (!documentText.trim() && !pdfBase64) {
      setQaError('Load or upload a tender document before asking questions.');
      return;
    }

    setAsking(true);
    setQaError(null);
    if (!presetQuestion) setQuestion('');

    try {
      const resp = await fetch('/api/v1/assistant/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          fileName,
          documentText: pdfBase64 ? undefined : documentText,
          pdfBase64: pdfBase64 || undefined,
          mimeType: mimeType || undefined,
        }),
      });
      const rawText = await resp.text();
      let json: {
        data?: { answer: string; found_in_document: boolean; citations?: { location: string; quote: string }[]; caveat?: string };
        error?: string;
      } = {};
      try {
        json = JSON.parse(rawText);
      } catch {
        setQaError(`Document assistant returned an unexpected response (HTTP ${resp.status}). Please retry.`);
        return;
      }
      if (!resp.ok || !json.data) {
        setQaError(json.error || `Assistant query failed (HTTP ${resp.status}).`);
      } else {
        setQaHistory((prev) => [
          ...prev,
          {
            question: q,
            answer: json.data!.answer,
            foundInDocument: json.data!.found_in_document,
            citations: json.data!.citations || [],
            caveat: json.data!.caveat || '',
          },
        ]);
        logAction('ASSISTANT_QUERY', 'document', fileName, `Question: ${q.slice(0, 60)}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection failed.';
      setQaError(`Unable to reach document assistant (${msg}).`);
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Business Tools · Document Intelligence"
        title="Tender Document Assistant"
        description="Upload a tender PDF or paste notice text to extract structured dates, EMD, clauses, and BOQ lines, or ask cited questions grounded strictly in the document."
      />

      <DataNoticeBar text="Zero-cost mode active: runs local Ollama or deterministic clause extraction with citations (paid cloud APIs disabled). For binary PDFs, extract text locally with PyMuPDF/Tesseract or upload .txt/.md. Missing facts stay null / 'Not found in this document.'" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Upload & Document Source */}
        <section className="lg:col-span-5 bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#14213D]">Source Document</h2>
            <span className="text-xs font-mono text-slate-500 truncate max-w-[180px]">{fileName}</span>
          </div>

          <div
            onClick={() => fileInputRef.current?.click()}
            className="border border-dashed border-slate-300 rounded-xl p-5 text-center hover:border-[#0F5C45] hover:bg-blue-50/30 transition-colors cursor-pointer"
          >
            <Upload className="w-6 h-6 text-slate-400 mx-auto mb-2" />
            <div className="text-sm font-medium text-[#14213D]">Upload Tender PDF or TXT</div>
            <div className="text-xs text-slate-500 mt-0.5">Up to 10 MB · Processed server-side with citations</div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.md"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 mb-2">Or load a sample notice:</div>
            <div className="flex flex-col gap-2">
              {SAMPLE_TENDER_DOCS.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => loadSampleDoc(doc.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-left text-xs font-medium transition-colors cursor-pointer ${
                    fileName === doc.name && !pdfBase64
                      ? 'border-[#0F5C45] bg-[#E7F1EC]/60 text-[#14213D]'
                      : 'border-[#E3EAE6] text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                  <span className="truncate">{doc.name}</span>
                </button>
              ))}
            </div>
          </div>

          {!pdfBase64 ? (
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Document Text (editable excerpt)
              </label>
              <textarea
                value={documentText}
                onChange={(e) => setDocumentText(e.target.value)}
                rows={10}
                className="w-full p-3 text-xs font-mono leading-relaxed bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg focus:outline-none focus:bg-white focus:border-[#0F5C45]"
              />
            </div>
          ) : (
            <div className="p-3 bg-slate-50 border border-[#E3EAE6] rounded-lg text-xs text-slate-700">
              Binary PDF ready for multimodal extraction: <strong className="font-mono">{fileName}</strong>
            </div>
          )}

          <button
            type="button"
            disabled={extracting}
            onClick={handleAnalyze}
            className="w-full py-2.5 px-4 rounded-lg bg-[#0F5C45] text-white text-sm font-medium hover:bg-[#0B4635] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {extracting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{extracting ? 'Extracting Structured Fields...' : 'Extract Tender Fields & Clauses'}</span>
          </button>

          {extractError && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{extractError}</span>
            </div>
          )}
        </section>

        {/* Right: Structured Extraction + Grounded Q&A */}
        <div className="lg:col-span-7 space-y-5">
          {/* Structured Extraction Output */}
          <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-base font-semibold text-[#14213D]">Structured Extraction Contract</h2>
                <p className="text-xs text-slate-500">Missing fields stay explicitly null — never guessed.</p>
              </div>
              {extracted && (
                <span className="text-xs font-mono tabular-nums text-[#0F5C45]">
                  Confidence {(extracted.confidence * 100).toFixed(0)}%
                </span>
              )}
            </div>

            {!extracted && !extracting && (
              <div className="py-8 text-center text-sm text-slate-500 border border-dashed border-[#E3EAE6] rounded-lg">
                Click "Extract Tender Fields & Clauses" to generate the structured extraction JSON view with page citations.
              </div>
            )}

            {extracting && (
              <div className="py-8 max-w-md mx-auto space-y-4 text-center">
                <TypingIndicator label="Reading clauses, dates, EMD, and BOQ tables…" />
                <ProcessingBar />
              </div>
            )}

            {extracted && !extracting && (
              <div className="space-y-5 nx-page-enter">
                <p className="text-sm text-slate-700 leading-relaxed">{extracted.summary}</p>

                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs border-t border-b border-slate-100 py-4">
                  {[
                    ['Tender ID', extracted.tender_external_id],
                    ['Authority', extracted.authority],
                    ['Published', extracted.published_at],
                    ['Closing Date', extracted.closing_at],
                    ['Estimated Value', extracted.estimated_value],
                    ['EMD', extracted.emd],
                    ['Tender Fee', extracted.tender_fee],
                    ['Bid Opening', extracted.bid_opening_at],
                  ].map(([label, val]) => (
                    <div key={String(label)}>
                      <dt className="text-slate-500">{label}</dt>
                      <dd className={`mt-0.5 font-mono tabular-nums font-medium ${val ? 'text-[#14213D]' : 'text-slate-400 italic'}`}>
                        {val ?? 'null (not stated)'}
                      </dd>
                    </div>
                  ))}
                  {extracted.official_url && (
                    <div>
                      <dt className="text-slate-500">Official URL</dt>
                      <dd className="mt-0.5">
                        <ExternalPortalLink href={extracted.official_url} label="Open portal" className="text-xs" />
                      </dd>
                    </div>
                  )}
                </dl>

                {extracted.unresolved_fields.length > 0 && (
                  <div className="text-xs text-[#B45309]">
                    <span className="font-medium">Unresolved / missing in document:</span>{' '}
                    {extracted.unresolved_fields.join(', ')}
                  </div>
                )}

                {extracted.clauses.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-[#14213D] mb-2">Extracted Clauses</h3>
                    <div className="divide-y divide-[#E3EAE6] border border-[#E3EAE6] rounded-lg">
                      {extracted.clauses.map((c, idx) => (
                        <div key={idx} className="p-3 text-xs">
                          <div className="flex items-center justify-between gap-2 font-medium text-[#14213D]">
                            <span>Clause {c.clause_no} · {c.type}</span>
                            <span className="font-mono text-slate-500">{c.citation}</span>
                          </div>
                          <p className="mt-1 text-slate-600 leading-relaxed">{c.requirement}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {extracted.items.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-[#14213D] mb-2">Extracted BOQ Items</h3>
                    <div className="overflow-x-auto border border-[#E3EAE6] rounded-lg">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 border-b border-[#E3EAE6] text-left text-slate-500">
                          <tr>
                            <th className="py-2 px-3">Item</th>
                            <th className="py-2 px-3 text-right">Qty</th>
                            <th className="py-2 px-3 text-right">Est. Rate</th>
                            <th className="py-2 px-3 text-right">Citation</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E3EAE6]">
                          {extracted.items.map((it, idx) => (
                            <tr key={idx}>
                              <td className="py-2 px-3 font-medium text-[#14213D]">{it.description}</td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                                {it.quantity ?? 'null'} {it.unit ?? ''}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                                {it.estimated_rate ?? 'null'}
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-slate-500 whitespace-nowrap">
                                {it.citation}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <h3 className="text-xs font-semibold text-[#14213D] mb-2 flex items-center gap-1.5">
                      <CheckSquare className="w-3.5 h-3.5 text-[#0F5C45]" />
                      <span>Submission Checklist</span>
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {extracted.submission_checklist.map((item, idx) => (
                        <li key={idx}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-[#14213D] mb-2">Clarification Questions to Verify</h3>
                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {extracted.clarification_questions.map((item, idx) => (
                        <li key={idx}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Grounded Q&A */}
          <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#14213D]">Ask Cited Questions About This Document</h2>
              <p className="text-xs text-slate-500">Every answer cites page/clause references or states "Not found in this document."</p>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                'What is the revised closing date and EMD?',
                'What turnover and certifications are required?',
                'What is the warranty period stated?',
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleAsk(undefined, prompt)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#E3EAE6] text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {qaHistory.length > 0 && (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {qaHistory.map((turn, idx) => (
                  <div key={idx} className="p-3.5 rounded-lg border border-[#E3EAE6] bg-slate-50/50 space-y-2">
                    <div className="text-xs font-semibold text-[#14213D]">Q: {turn.question}</div>
                    <p className={`text-sm leading-relaxed ${turn.foundInDocument ? 'text-slate-800' : 'text-[#B45309]'}`}>
                      {turn.answer}
                    </p>
                    {turn.citations.length > 0 && (
                      <div className="pt-2 border-t border-[#E3EAE6]/80 space-y-1">
                        {turn.citations.map((cit, ci) => (
                          <div key={ci} className="text-[11px] text-slate-600">
                            <span className="font-mono font-medium text-[#14213D]">[{cit.location}]</span> "{cit.quote}"
                          </div>
                        ))}
                      </div>
                    )}
                    {turn.caveat && <div className="text-[11px] text-slate-500 italic">{turn.caveat}</div>}
                  </div>
                ))}
              </div>
            )}

            {asking && (
              <div className="px-3.5 py-2.5 rounded-xl bg-[#E7F1EC]/70 border border-[#D4E4DC] nx-alert-in">
                <TypingIndicator label="Checking clauses and preparing cited answer…" />
              </div>
            )}

            {qaError && (
              <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C] nx-alert-in">
                {qaError}
              </div>
            )}

            <form onSubmit={(e) => handleAsk(e)} className="flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about EMD, deadlines, BOQ quantities, penalties..."
                className="flex-1 h-10 px-3 text-sm bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg transition-colors focus:outline-none focus:bg-white focus:border-[#0F5C45]"
              />
              <button
                type="submit"
                disabled={asking || !question.trim()}
                className="px-4 h-10 rounded-lg bg-[#0F5C45] text-white text-xs font-semibold hover:bg-[#0B4635] nx-btn inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {asking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>Ask</span>
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
