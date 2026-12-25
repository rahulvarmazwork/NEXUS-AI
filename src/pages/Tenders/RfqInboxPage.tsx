import React, { useState } from 'react';
import { useNexus } from '../../context/NexusContext';
import { formatDateShort, formatInr } from '../../utils/formatters';
import { DataNoticeBar, EmptyState, PageHeader, StatusLabel } from '../../components/common/Primitives';

export function RfqInboxPage() {
  const { rfqs, submitRfqQuote, updateRfqStatus, navigate } = useNexus();
  const [quotingId, setQuotingId] = useState<string | null>(null);
  const [rateInput, setRateInput] = useState('');
  const [leadInput, setLeadInput] = useState('21');
  const [noteInput, setNoteInput] = useState('');

  const handleQuoteSubmit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    submitRfqQuote(id, Number(rateInput) || 0, Number(leadInput) || 21, noteInput);
    setQuotingId(null);
    setRateInput('');
    setNoteInput('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Supplier Network · RFQ Inbox"
        title="Buyer Enquiries & Supplier Quotations"
        description="Track RFQs across draft, sent, viewed, quoted, and closed states. Simulate responding as a supplier or closing as a buyer."
        actions={
          <button
            type="button"
            onClick={() => navigate('/suppliers')}
            className="px-4 py-2 rounded-lg bg-[#0F5C45] text-white text-xs font-medium hover:bg-[#0B4635] cursor-pointer whitespace-nowrap"
          >
            New RFQ from Directory
          </button>
        }
      />

      <DataNoticeBar text="Prototype workflow — no payment handling or binding contract execution occurs inside NEXUS AI." />

      {rfqs.length === 0 ? (
        <EmptyState
          title="No RFQs in inbox"
          description="Send a quotation request from the Supplier Directory to track responses here."
          actionLabel="Browse Suppliers"
          onAction={() => navigate('/suppliers')}
        />
      ) : (
        <div className="space-y-4">
          {rfqs.map((r) => (
            <article key={r.id} className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                    <span className="font-mono font-medium text-[#14213D]">{r.id}</span>
                    <span>·</span>
                    <span>Created {formatDateShort(r.createdAt)}</span>
                    <span>·</span>
                    <span>Expected {formatDateShort(r.expectedDate)}</span>
                  </div>
                  <h2 className="text-base font-semibold text-[#14213D] mt-1">{r.item}</h2>
                  <p className="text-xs text-slate-600 mt-1">{r.specification}</p>
                </div>
                <StatusLabel status={r.status} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <div className="text-slate-500">Buyer</div>
                  <div className="font-medium text-[#14213D] mt-0.5">{r.buyerName}</div>
                </div>
                <div>
                  <div className="text-slate-500">Supplier</div>
                  <div className="font-medium text-[#14213D] mt-0.5">{r.supplierName}</div>
                </div>
                <div>
                  <div className="text-slate-500">Quantity</div>
                  <div className="font-mono tabular-nums font-medium text-[#14213D] mt-0.5">{r.quantity} {r.unit}</div>
                </div>
                <div>
                  <div className="text-slate-500">Delivery Location</div>
                  <div className="font-medium text-[#14213D] mt-0.5">{r.deliveryLocation}</div>
                </div>
              </div>

              {r.status === 'quoted' && r.quotedUnitRateInr !== undefined && (
                <div className="p-3.5 bg-teal-50/50 border border-teal-200/70 rounded-lg text-xs space-y-1">
                  <div className="font-semibold text-[#0F5C45]">Supplier Quotation Received</div>
                  <div className="text-[#14213D]">
                    Unit Rate: <span className="font-mono tabular-nums font-semibold">{formatInr(r.quotedUnitRateInr)}</span> / {r.unit}
                    {' · '}Total (est.): <span className="font-mono tabular-nums font-semibold">{formatInr(r.quotedUnitRateInr * r.quantity)}</span>
                    {' · '}Lead time: <span className="font-mono tabular-nums">{r.quotedLeadTimeDays} days</span>
                  </div>
                  {r.quotedNote && <div className="text-slate-600">{r.quotedNote}</div>}
                </div>
              )}

              {quotingId === r.id ? (
                <form onSubmit={(e) => handleQuoteSubmit(e, r.id)} className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Unit Rate (₹ / {r.unit})</label>
                    <input type="number" required min={1} value={rateInput} onChange={(e) => setRateInput(e.target.value)} placeholder="e.g. 2650000" className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Lead Time (days)</label>
                    <input type="number" required min={1} value={leadInput} onChange={(e) => setLeadInput(e.target.value)} className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Notes / Validity</label>
                    <input value={noteInput} onChange={(e) => setNoteInput(e.target.value)} placeholder="Ex-works, GST extra..." className="w-full h-9 px-3 text-xs bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
                  </div>
                  <div className="sm:col-span-3 flex justify-end gap-2">
                    <button type="button" onClick={() => setQuotingId(null)} className="px-3 py-1.5 text-xs text-slate-600 border border-[#E3EAE6] rounded-lg cursor-pointer">Cancel</button>
                    <button type="submit" className="px-3.5 py-1.5 text-xs font-medium bg-[#0F5C45] text-white rounded-lg cursor-pointer">Submit Quotation</button>
                  </div>
                </form>
              ) : (
                <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                  {r.status !== 'quoted' && r.status !== 'closed' && (
                    <button
                      type="button"
                      onClick={() => setQuotingId(r.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#0F5C45] text-white text-xs font-medium hover:bg-[#0B4635] cursor-pointer"
                    >
                      Submit Quote (Supplier view)
                    </button>
                  )}
                  {r.status === 'sent' && (
                    <button
                      type="button"
                      onClick={() => updateRfqStatus(r.id, 'viewed')}
                      className="px-3 py-1.5 rounded-lg border border-[#E3EAE6] text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Mark Viewed
                    </button>
                  )}
                  {r.status !== 'closed' && (
                    <button
                      type="button"
                      onClick={() => updateRfqStatus(r.id, 'closed')}
                      className="px-3 py-1.5 rounded-lg border border-[#E3EAE6] text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Close RFQ
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
