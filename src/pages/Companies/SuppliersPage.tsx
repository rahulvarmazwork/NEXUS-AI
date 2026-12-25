import React, { useMemo, useState } from 'react';
import { ArrowLeft, Search, X } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { formatInr } from '../../utils/formatters';
import { DataNoticeBar, EmptyState, PageHeader, StatusLabel } from '../../components/common/Primitives';

export function SuppliersPage({ selectedId }: { selectedId?: string }) {
  const { suppliers, businessProfile, createRfq, navigate } = useNexus();
  const [query, setQuery] = useState('');
  const [materialFilter, setMaterialFilter] = useState('All');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [rfqSupplierId, setRfqSupplierId] = useState<string | null>(null);

  const materialsList = useMemo(
    () => ['All', ...Array.from(new Set(suppliers.flatMap((s) => s.materials)))],
    [suppliers]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (verifiedOnly && s.verificationStatus !== 'verified') return false;
      if (materialFilter !== 'All' && !s.materials.includes(materialFilter)) return false;
      if (q && !(s.legalName.toLowerCase().includes(q) || s.city.toLowerCase().includes(q) || s.state.toLowerCase().includes(q) || s.materials.some((m) => m.toLowerCase().includes(q)))) {
        return false;
      }
      return true;
    });
  }, [suppliers, query, materialFilter, verifiedOnly]);

  const supplier = selectedId ? suppliers.find((s) => s.id === selectedId) : undefined;
  const rfqTarget = rfqSupplierId ? suppliers.find((s) => s.id === rfqSupplierId) : undefined;

  const handleRfqSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!rfqTarget) return;
    const form = new FormData(e.currentTarget);
    createRfq({
      supplierId: rfqTarget.id,
      supplierName: rfqTarget.legalName,
      buyerName: businessProfile.legalName,
      item: String(form.get('item')),
      specification: String(form.get('specification')),
      quantity: Number(form.get('quantity') || 1),
      unit: String(form.get('unit') || 'Nos'),
      deliveryLocation: String(form.get('deliveryLocation')),
      expectedDate: String(form.get('expectedDate')),
    });
    setRfqSupplierId(null);
  };

  const renderRfqModal = () => {
    if (!rfqTarget) return null;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
        <div className="bg-white border border-[#E3EAE6] rounded-xl w-full max-w-lg p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#14213D]">Send Request for Quotation</h2>
              <p className="text-xs text-slate-500 mt-0.5">To: {rfqTarget.legalName} · {rfqTarget.city}, {rfqTarget.state}</p>
            </div>
            <button type="button" onClick={() => setRfqSupplierId(null)} className="p-1 text-slate-500 hover:text-[#14213D] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleRfqSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Material / Item</label>
              <input name="item" required defaultValue={rfqTarget.catalogue[0]?.item || ''} className="w-full h-9 px-3 text-sm bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Technical Specification</label>
              <textarea name="specification" required rows={2} defaultValue={rfqTarget.catalogue[0]?.spec || ''} className="w-full p-2.5 text-xs bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Quantity</label>
                <input name="quantity" type="number" min={1} required defaultValue={10} className="w-full h-9 px-3 text-sm font-mono tabular-nums bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Unit</label>
                <input name="unit" required defaultValue={rfqTarget.catalogue[0]?.unit || 'MT'} className="w-full h-9 px-3 text-sm bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Delivery Location</label>
                <input name="deliveryLocation" required defaultValue={`${businessProfile.state} Site Depot`} className="w-full h-9 px-3 text-xs bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Expected Delivery Date</label>
                <input name="expectedDate" type="date" required defaultValue="2027-02-28" className="w-full h-9 px-3 text-xs font-mono bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setRfqSupplierId(null)} className="px-4 py-2 rounded-lg border border-[#E3EAE6] text-xs font-medium text-slate-700 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F5C45] text-white text-xs font-medium hover:bg-[#0B4635] cursor-pointer">
                Send RFQ
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  };

  if (selectedId && supplier) {
    return (
      <div className="space-y-6">
        <button type="button" onClick={() => navigate('/suppliers')} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#14213D] cursor-pointer">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Supplier Directory</span>
        </button>

        <PageHeader
          kicker={`Supplier Profile · ${supplier.city}, ${supplier.state} · Est. ${supplier.establishedYear}`}
          title={supplier.legalName}
          description={`Service areas: ${supplier.serviceAreas.join(', ')} · Capacity: ${supplier.capacityBand}`}
          actions={
            <button
              type="button"
              onClick={() => setRfqSupplierId(supplier.id)}
              className="px-4 py-2 rounded-lg bg-[#0F5C45] text-white text-xs font-medium hover:bg-[#0B4635] cursor-pointer whitespace-nowrap"
            >
              Request Quotation (RFQ)
            </button>
          }
        />

        <DataNoticeBar text="Private contact details and uploaded verification documents are masked until both parties consent via RFQ." />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Verification Status</div>
            <div className="mt-2"><StatusLabel status={supplier.verificationStatus} /></div>
            <div className="text-[11px] text-slate-500 mt-1">{supplier.evidenceSource}</div>
          </div>
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Certifications</div>
            <div className="mt-1.5 text-sm font-medium text-[#14213D]">{supplier.certifications.join(' · ')}</div>
          </div>
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Contact Channel</div>
            <div className="mt-1.5 text-xs font-mono text-slate-700">{supplier.contactMasked}</div>
          </div>
        </div>

        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[#14213D] mb-3">Product & Material Catalogue</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E3EAE6] text-left text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">Item</th>
                  <th className="py-2.5 pr-4">Specification</th>
                  <th className="py-2.5 pr-4">Unit</th>
                  <th className="py-2.5 text-right">Indicative Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE6]">
                {supplier.catalogue.map((c, idx) => (
                  <tr key={idx}>
                    <td className="py-3 pr-4 font-medium text-[#14213D]">{c.item}</td>
                    <td className="py-3 pr-4 text-xs text-slate-600">{c.spec}</td>
                    <td className="py-3 pr-4 text-xs text-slate-600">{c.unit}</td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#14213D]">{formatInr(c.indicativeRateInr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {renderRfqModal()}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Supplier Network · Directory"
        title="Suppliers & Manufacturers"
        description="Discover regional suppliers matching BOQ material categories. Verification status is maintained through human review."
        actions={
          <button
            type="button"
            onClick={() => navigate('/rfq/inbox')}
            className="px-4 py-2 rounded-lg border border-[#E3EAE6] bg-white text-[#14213D] text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            Open RFQ Inbox
          </button>
        }
      />

      <div className="bg-white border border-[#E3EAE6] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by supplier, city, state, or material..."
            className="w-full h-9 pl-9 pr-3 text-sm bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg focus:outline-none focus:bg-white focus:border-[#0F5C45]"
          />
        </div>
        <select
          aria-label="Filter by material"
          value={materialFilter}
          onChange={(e) => setMaterialFilter(e.target.value)}
          className="h-9 px-3 text-xs font-medium bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg"
        >
          {materialsList.map((m) => (
            <option key={m} value={m}>{m === 'All' ? 'All Materials' : m}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-xs text-slate-700 whitespace-nowrap cursor-pointer px-1">
          <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} className="rounded border-slate-300" />
          <span>Verified only</span>
        </label>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No suppliers found"
          description="Adjust your material or verification filter to view all suppliers."
          actionLabel="Clear filters"
          onAction={() => {
            setQuery('');
            setMaterialFilter('All');
            setVerifiedOnly(false);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((s) => (
            <article key={s.id} className="bg-white border border-[#E3EAE6] rounded-xl p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <button
                      type="button"
                      onClick={() => navigate(`/suppliers/${s.id}`)}
                      className="text-base font-semibold text-[#14213D] hover:text-[#0F5C45] text-left cursor-pointer"
                    >
                      {s.legalName}
                    </button>
                    <div className="text-xs text-slate-500 mt-0.5">{s.city}, {s.state} · {s.capacityBand}</div>
                  </div>
                  <StatusLabel status={s.verificationStatus} />
                </div>
                <div className="mt-3 text-xs text-slate-700">
                  <span className="text-slate-500">Materials: </span>{s.materials.join(' · ')}
                </div>
                <div className="mt-1 text-xs text-slate-600">
                  <span className="text-slate-500">Certifications: </span>{s.certifications.join(' · ')}
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                <span className="text-[11px] font-mono text-slate-500">{s.catalogue.length} catalogue items</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/suppliers/${s.id}`)}
                    className="px-3 py-1.5 rounded-lg border border-[#E3EAE6] text-xs font-medium text-[#14213D] hover:bg-slate-50 cursor-pointer"
                  >
                    View profile
                  </button>
                  <button
                    type="button"
                    onClick={() => setRfqSupplierId(s.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#0F5C45] text-white text-xs font-medium hover:bg-[#0B4635] cursor-pointer"
                  >
                    Send RFQ
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {renderRfqModal()}
    </div>
  );
}
