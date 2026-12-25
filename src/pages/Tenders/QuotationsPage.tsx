import React, { useMemo, useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { exportToCsv, formatInr } from '../../utils/formatters';
import { DataNoticeBar, PageHeader } from '../../components/common/Primitives';

export function QuotationsPage() {
  const { quotationLines, setQuotationLines, businessProfile, logAction, notify } = useNexus();
  const [quoteTitle, setQuoteTitle] = useState('Draft BOQ Costing — NHAI Package IV Electrical');
  const [notes, setNotes] = useState('Rates indicative ex-works excluding site unloading and statutory insurance. Valid for 30 days. Review before final submission on official portal.');

  const totals = useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    quotationLines.forEach((line) => {
      const amt = line.quantity * line.unitRateInr;
      subtotal += amt;
      tax += (amt * line.gstPct) / 100;
    });
    return { subtotal, tax, grand: subtotal + tax };
  }, [quotationLines]);

  const addLine = () => {
    setQuotationLines((prev) => [
      ...prev,
      {
        id: `ql-${Date.now()}`,
        description: 'New BOQ Material / Service Line',
        unit: 'Nos',
        quantity: 1,
        unitRateInr: 10000,
        gstPct: 18,
      },
    ]);
  };

  const updateLine = (id: string, patch: Partial<(typeof quotationLines)[number]>) => {
    setQuotationLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const removeLine = (id: string) => {
    setQuotationLines((prev) => prev.filter((l) => l.id !== id));
  };

  const handleExport = () => {
    exportToCsv(
      'nexus-draft-quotation.csv',
      ['Description', 'Unit', 'Quantity', 'Unit Rate (INR)', 'Taxable Value (INR)', 'GST %', 'Line Total (INR)'],
      quotationLines.map((l) => {
        const base = l.quantity * l.unitRateInr;
        const total = base * (1 + l.gstPct / 100);
        return [l.description, l.unit, l.quantity, l.unitRateInr, base, l.gstPct, total];
      })
    );
    logAction('QUOTATION_EXPORTED', 'quotation', quoteTitle, `Exported ${quotationLines.length} lines totalling ${formatInr(totals.grand)}`);
    notify('Draft quotation CSV downloaded');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Business Tools · Draft Quotation Builder"
        title="BOQ Costing & Quotation Worksheet"
        description="Build internal tender costing sheets with line-item quantities, unit rates, and GST calculations before preparing your official portal bid."
        actions={
          <>
            <button
              type="button"
              onClick={addLine}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E3EAE6] bg-white text-[#14213D] text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Line</span>
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F5C45] text-white text-xs font-medium hover:bg-[#0B4635] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </>
        }
      />

      <DataNoticeBar text="Internal costing draft only. Always review rates, taxes, and price-variation clauses before submitting on the issuing authority's portal." />

      <div className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Worksheet Title</label>
            <input
              value={quoteTitle}
              onChange={(e) => setQuoteTitle(e.target.value)}
              className="w-full h-9 px-3 text-sm font-medium bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg focus:outline-none focus:bg-white focus:border-[#0F5C45]"
            />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500 mb-1">Prepared By</div>
            <div className="h-9 px-3 flex items-center text-sm text-[#14213D] bg-slate-50 border border-[#E3EAE6] rounded-lg truncate">
              {businessProfile.legalName}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E3EAE6] text-left text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-3 min-w-[260px]">Description / BOQ Line</th>
                <th className="py-2.5 px-2 w-24">Unit</th>
                <th className="py-2.5 px-2 w-28 text-right">Quantity</th>
                <th className="py-2.5 px-2 w-36 text-right">Unit Rate (₹)</th>
                <th className="py-2.5 px-2 w-24 text-right">GST %</th>
                <th className="py-2.5 px-2 text-right whitespace-nowrap">Line Total</th>
                <th className="py-2.5 pl-2 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EAE6]">
              {quotationLines.map((line) => {
                const lineTotal = line.quantity * line.unitRateInr * (1 + line.gstPct / 100);
                return (
                  <tr key={line.id}>
                    <td className="py-2.5 pr-3">
                      <input
                        value={line.description}
                        onChange={(e) => updateLine(line.id, { description: e.target.value })}
                        className="w-full h-9 px-2.5 text-xs bg-[#F5F7F6] border border-[#E3EAE6] rounded-md focus:bg-white focus:border-[#0F5C45] focus:outline-none"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        value={line.unit}
                        onChange={(e) => updateLine(line.id, { unit: e.target.value })}
                        className="w-full h-9 px-2 text-xs bg-[#F5F7F6] border border-[#E3EAE6] rounded-md"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        min={0}
                        value={line.quantity}
                        onChange={(e) => updateLine(line.id, { quantity: Number(e.target.value) || 0 })}
                        className="w-full h-9 px-2 text-xs font-mono tabular-nums text-right bg-[#F5F7F6] border border-[#E3EAE6] rounded-md"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        min={0}
                        value={line.unitRateInr}
                        onChange={(e) => updateLine(line.id, { unitRateInr: Number(e.target.value) || 0 })}
                        className="w-full h-9 px-2 text-xs font-mono tabular-nums text-right bg-[#F5F7F6] border border-[#E3EAE6] rounded-md"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <select
                        value={line.gstPct}
                        onChange={(e) => updateLine(line.id, { gstPct: Number(e.target.value) })}
                        className="w-full h-9 px-1.5 text-xs font-mono tabular-nums bg-[#F5F7F6] border border-[#E3EAE6] rounded-md"
                      >
                        <option value={0}>0%</option>
                        <option value={5}>5%</option>
                        <option value={12}>12%</option>
                        <option value={18}>18%</option>
                        <option value={28}>28%</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs font-medium text-[#14213D] whitespace-nowrap">
                      {formatInr(lineTotal)}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <button
                        type="button"
                        aria-label="Delete line"
                        onClick={() => removeLine(line.id)}
                        className="p-1.5 text-slate-400 hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4 border-t border-[#E3EAE6]">
          <div className="lg:col-span-7">
            <label className="block text-xs font-medium text-slate-500 mb-1">Terms & Assumptions</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full p-3 text-xs bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg focus:outline-none focus:bg-white focus:border-[#0F5C45]"
            />
          </div>
          <div className="lg:col-span-5 bg-slate-50 border border-[#E3EAE6] rounded-xl p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Taxable Subtotal</span>
              <span className="font-mono tabular-nums font-medium">{formatInr(totals.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Total GST</span>
              <span className="font-mono tabular-nums font-medium">{formatInr(totals.tax)}</span>
            </div>
            <div className="pt-2 border-t border-[#E3EAE6] flex justify-between text-base font-semibold text-[#14213D]">
              <span>Estimated Total</span>
              <span className="font-mono tabular-nums">{formatInr(totals.grand)}</span>
            </div>
            <div className="text-right text-[11px] font-mono tabular-nums text-slate-500">
              ≈ ₹{(totals.grand / 1e7).toFixed(2)} Crore
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
