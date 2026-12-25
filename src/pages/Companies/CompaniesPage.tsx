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
import { ArrowLeft, Bookmark, CandlestickChart, Download, Search } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { exportToCsv, formatCrore, formatDateShort, formatInr } from '../../utils/formatters';
import { TRADER_INSTRUMENTS } from '../../data/traderData';
import {
  DataNoticeBar,
  ExternalPortalLink,
  PageHeader,
  StatusLabel,
} from '../../components/common/Primitives';

export function CompaniesPage({ selectedId }: { selectedId?: string }) {
  const { companies, projects, savedCompanyIds, toggleSaveCompany, navigate } = useNexus();
  const [query, setQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState('All');

  const sectors = useMemo(() => ['All', ...Array.from(new Set(companies.map((c) => c.sector)))], [companies]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return companies.filter((c) => {
      if (sectorFilter !== 'All' && c.sector !== sectorFilter) return false;
      if (q && !(c.name.toLowerCase().includes(q) || c.nseSymbol.toLowerCase().includes(q) || c.sector.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });
  }, [companies, query, sectorFilter]);

  const company = selectedId ? companies.find((c) => c.id === selectedId) : undefined;

  if (selectedId && company) {
    const saved = savedCompanyIds.includes(company.id);
    const confirmed = company.exposures.filter((e) => e.status === 'confirmed');
    const inferredOrCandidate = company.exposures.filter((e) => e.status !== 'confirmed');

    const handleExportCompany = () => {
      exportToCsv(
        `nexus-company-exposure-${company.nseSymbol}.csv`,
        ['Period', 'Revenue (Cr)', 'EBITDA (Cr)', 'EBITDA Margin %', 'Net Debt (Cr)', 'Operating Cash Flow (Cr)'],
        company.financials.map((f) => [f.period, f.revenueCr, f.ebitdaCr, f.ebitdaMarginPct, f.netDebtCr, f.operatingCashFlowCr])
      );
    };

    return (
      <div key={company.id} className="space-y-6 nx-page-enter">
        <button type="button" onClick={() => navigate('/companies')} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#14213D] cursor-pointer transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Company Screener</span>
        </button>

        <PageHeader
          kicker={`NSE: ${company.nseSymbol} · BSE: ${company.bseCode} · CIN: ${company.cin}`}
          title={company.name}
          description={company.summary}
          actions={
            <>
              {TRADER_INSTRUMENTS.some((inst) => inst.symbol === company.nseSymbol) && (
                <button
                  type="button"
                  onClick={() => navigate(`/trader/terminal?symbol=${encodeURIComponent(company.nseSymbol)}`)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border bg-white text-[#14213D] border-[#E3EAE6] hover:bg-slate-50 cursor-pointer whitespace-nowrap nx-btn"
                >
                  <CandlestickChart className="w-3.5 h-3.5" />
                  <span>Open Trader Terminal</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => toggleSaveCompany(company.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border cursor-pointer whitespace-nowrap nx-btn ${
                  saved ? 'bg-[#14213D] text-white border-[#14213D]' : 'bg-white text-[#14213D] border-[#E3EAE6] hover:bg-slate-50'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{saved ? 'In Watchlist' : 'Add to Watchlist'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportCompany}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F5C45] text-white text-xs font-medium hover:bg-[#0B4635] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Report CSV</span>
              </button>
            </>
          }
        />

        <DataNoticeBar text={`Price data: ${company.priceFeedType} as of ${company.priceAsOf}. Do not equate contract value with revenue or profit.`} />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Reference Price (Sample EOD)</div>
            <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-[#14213D]">{formatInr(company.currentPriceInr)}</div>
            <div className={`text-xs font-mono tabular-nums mt-0.5 ${company.priceChangePct >= 0 ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>
              {company.priceChangePct >= 0 ? '+' : ''}{company.priceChangePct}% day
            </div>
          </div>
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Market Cap (Sample)</div>
            <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-[#14213D]">{formatCrore(company.marketCapCr)}</div>
          </div>
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Disclosed Order Book</div>
            <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-[#14213D]">
              {company.orderBookCr !== null ? formatCrore(company.orderBookCr) : 'N/A'}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">{company.orderBookAsOf}</div>
          </div>
          <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
            <div className="text-xs text-slate-500">Project Links</div>
            <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-[#14213D]">
              {confirmed.length} / {company.exposures.length}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Confirmed vs total tracked</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-6 bg-white border border-[#E3EAE6] rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-base font-semibold text-[#14213D]">Price History (6M Sample EOD)</h2>
                <p className="text-xs text-slate-500">Illustrative delayed series · NSE/BSE licensing required for live quotes</p>
              </div>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={company.priceHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE6" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#475569' }} domain={['dataMin * 0.96', 'dataMax * 1.04']} />
                  <Tooltip formatter={(val: unknown) => formatInr(Number(val))} />
                  <Area type="monotone" dataKey="close" stroke="#14213D" fill="#E3EAE6" name="Close Price" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="lg:col-span-6 bg-white border border-[#E3EAE6] rounded-xl p-5">
            <h2 className="text-base font-semibold text-[#14213D] mb-1">Financial Summary (₹ Crore)</h2>
            <p className="text-xs text-slate-500 mb-3">Focus on margins, debt, and operating cash flow — not contract value alone</p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#E3EAE6] text-left font-medium text-slate-500">
                    <th className="py-2 pr-3">Period</th>
                    <th className="py-2 px-2 text-right">Revenue</th>
                    <th className="py-2 px-2 text-right">EBITDA</th>
                    <th className="py-2 px-2 text-right">Margin</th>
                    <th className="py-2 px-2 text-right">Net Debt</th>
                    <th className="py-2 pl-2 text-right">OCF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EAE6] font-mono tabular-nums">
                  {company.financials.map((f) => (
                    <tr key={f.period}>
                      <td className="py-2.5 pr-3 font-sans font-medium text-[#14213D]">{f.period}</td>
                      <td className="py-2.5 px-2 text-right">{f.revenueCr.toLocaleString('en-IN')}</td>
                      <td className="py-2.5 px-2 text-right">{f.ebitdaCr.toLocaleString('en-IN')}</td>
                      <td className="py-2.5 px-2 text-right">{f.ebitdaMarginPct.toFixed(1)}%</td>
                      <td className="py-2.5 px-2 text-right">{f.netDebtCr.toLocaleString('en-IN')}</td>
                      <td className="py-2.5 pl-2 text-right">{f.operatingCashFlowCr.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Confirmed vs Inferred/Candidate Separation */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
            <h2 className="text-base font-semibold text-[#0F5C45] mb-1">Confirmed Contracts & Links</h2>
            <p className="text-xs text-slate-500 mb-3">Backed by official award summaries or verified filings</p>
            {confirmed.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">No confirmed awards mapped in this sample dataset.</p>
            ) : (
              <div className="divide-y divide-[#E3EAE6]">
                {confirmed.map((exp) => {
                  const prj = projects.find((p) => p.id === exp.projectId);
                  return (
                    <div key={exp.evidence.id} className="py-3 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <button type="button" onClick={() => navigate(`/projects/${exp.projectId}`)} className="text-sm font-medium text-[#14213D] hover:text-[#0F5C45] text-left cursor-pointer">
                          {prj?.name || exp.projectId}
                        </button>
                        <StatusLabel status={exp.status} />
                      </div>
                      <p className="text-xs text-slate-600">{exp.evidence.excerpt}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="font-mono tabular-nums">
                          {exp.evidence.documentTitle} · p.{exp.evidence.pageNo ?? '—'} · {formatDateShort(exp.evidence.publishedAt)}
                        </span>
                        <ExternalPortalLink href={exp.evidence.sourceUrl} label={exp.evidence.sourceName} className="text-[11px]" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
            <h2 className="text-base font-semibold text-[#B45309] mb-1">Inferred & Candidate Exposure</h2>
            <p className="text-xs text-slate-500 mb-3">Never treated as confirmed contracts — review evidence before citing</p>
            {inferredOrCandidate.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">No unconfirmed candidate relationships.</p>
            ) : (
              <div className="divide-y divide-[#E3EAE6]">
                {inferredOrCandidate.map((exp) => {
                  const prj = projects.find((p) => p.id === exp.projectId);
                  return (
                    <div key={exp.evidence.id} className="py-3 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <button type="button" onClick={() => navigate(`/projects/${exp.projectId}`)} className="text-sm font-medium text-[#14213D] hover:text-[#0F5C45] text-left cursor-pointer">
                          {prj?.name || exp.projectId}
                        </button>
                        <StatusLabel status={exp.status} />
                      </div>
                      <p className="text-xs text-slate-600">{exp.evidence.excerpt}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="font-mono tabular-nums">
                          Confidence {(exp.confidence * 100).toFixed(0)}% · {exp.evidence.sourceName}
                        </span>
                        <ExternalPortalLink href={exp.evidence.sourceUrl} label="Inspect notice" className="text-[11px]" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5">
          <h2 className="text-base font-semibold text-[#14213D] mb-2">Key Execution & Margin Risks</h2>
          <ul className="space-y-1.5 text-sm text-slate-700">
            {company.keyRisks.map((risk, idx) => (
              <li key={idx}>• {risk}</li>
            ))}
          </ul>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Investor Intelligence · Company Screener"
        title="Listed Company Exposure Intelligence"
        description="Screen NSE/BSE listed companies linked to tracked infrastructure projects. Confirmed awards are strictly separated from inferred bids and material exposure."
      />

      <DataNoticeBar text="Sample EOD financials and prices only. Commercial licensing is required for real-time NSE/BSE exchange feeds." />

      <div className="bg-white border border-[#E3EAE6] rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by company name, NSE symbol, or sector..."
            className="w-full h-9 pl-9 pr-3 text-sm bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg focus:outline-none focus:bg-white focus:border-[#0F5C45]"
          />
        </div>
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
      </div>

      <div className="bg-white border border-[#E3EAE6] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-[#E3EAE6] text-left text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Company</th>
                <th className="py-3 px-4">Sector</th>
                <th className="py-3 px-4 text-right">Price (Sample)</th>
                <th className="py-3 px-4 text-right">Market Cap</th>
                <th className="py-3 px-4 text-right">Confirmed Links</th>
                <th className="py-3 px-4 text-right">Candidate / Inferred</th>
                <th className="py-3 px-4 text-right">Watchlist</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EAE6]">
              {filtered.map((c) => {
                const conf = c.exposures.filter((e) => e.status === 'confirmed').length;
                const inf = c.exposures.filter((e) => e.status !== 'confirmed').length;
                const saved = savedCompanyIds.includes(c.id);
                return (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <button type="button" onClick={() => navigate(`/companies/${c.id}`)} className="font-medium text-[#14213D] hover:text-[#0F5C45] cursor-pointer text-left">
                        {c.name}
                      </button>
                      <div className="text-xs font-mono text-slate-500 mt-0.5">NSE: {c.nseSymbol} · BSE: {c.bseCode}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">{c.sector}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      <div className="font-medium text-[#14213D]">{formatInr(c.currentPriceInr)}</div>
                      <div className={`text-[11px] ${c.priceChangePct >= 0 ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>
                        {c.priceChangePct >= 0 ? '+' : ''}{c.priceChangePct}%
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">{formatCrore(c.marketCapCr)}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs font-semibold text-[#0F5C45]">{conf}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs font-semibold text-[#B45309]">{inf}</td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSaveCompany(c.id)}
                        className={`text-xs font-medium cursor-pointer ${saved ? 'text-[#0F5C45]' : 'text-[#0F5C45] hover:underline'}`}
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
    </div>
  );
}
