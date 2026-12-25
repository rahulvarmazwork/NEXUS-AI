import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Award,
  Building2,
  CalendarPlus,
  Clock,
  Download,
  FileText,
  IndianRupee,
} from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { DATA_SNAPSHOT_DATE } from '../../data/mockDatabase';
import { NATIONAL_SOURCES, STATE_SOURCES } from '../../data/sourcesRegistry';
import {
  daysUntil,
  exportToCsv,
  formatCrore,
  formatDateShort,
  formatInr,
} from '../../utils/formatters';
import {
  DataNoticeBar,
  ExternalPortalLink,
  KpiMetric,
  PageHeader,
  StatusLabel,
} from '../../components/common/Primitives';
import {
  RevealSection,
  RiskIndicatorBar,
  usePrefersReducedMotion,
} from '../../components/common/MotionPrimitives';
import type { PipelineStage } from '../../types';

const PIPELINE_LABELS: Record<PipelineStage, string> = {
  discovered: 'Discovered',
  reviewing: 'Reviewing',
  preparing: 'Preparing',
  submitted_externally: 'Submitted Externally',
  outcome: 'Outcome',
};

const TOOLTIP_STYLE = {
  borderRadius: 12,
  borderColor: '#E3EAE6',
  backgroundColor: '#FFFFFF',
  fontSize: 12,
  boxShadow: '0 8px 24px rgba(15, 92, 69, 0.10)',
};

export function DashboardPage() {
  const {
    role,
    setRole,
    navigate,
    projects,
    tenders,
    companies,
    materials,
    suppliers,
    rfqs,
    reviewQueue,
    savedCompanyIds,
    savedTenderIds,
    tenderPipeline,
    businessProfile,
    auditLogs,
  } = useNexus();
  const reducedMotion = usePrefersReducedMotion();
  const chartAnimProps = {
    isAnimationActive: !reducedMotion,
    animationDuration: 650,
    animationEasing: 'ease-out' as const,
  };

  const openTenders = useMemo(
    () => tenders.filter((t) => t.status === 'open' || t.status === 'corrigendum'),
    [tenders]
  );

  const newThisWeekCount = useMemo(
    () =>
      tenders.filter((t) => {
        const diff = Math.abs(daysUntil(t.publishedAt));
        return diff <= 14;
      }).length,
    [tenders]
  );

  const upcomingDeadlinesCount = useMemo(
    () => openTenders.filter((t) => {
      const d = daysUntil(t.closingAt);
      return d >= 0 && d <= 30;
    }).length,
    [openTenders]
  );

  const confirmedAwardsList = useMemo(
    () => companies.flatMap((c) => c.exposures.filter((e) => e.status === 'confirmed')),
    [companies]
  );

  const totalDisclosedAwardValue = useMemo(() => {
    const tenderAwardSum = tenders
      .filter((t) => t.awardedValueCr)
      .reduce((acc, t) => acc + (t.awardedValueCr || 0), 0);
    const companyAwardSum = confirmedAwardsList.reduce(
      (acc, e) => acc + (e.statedValueCr || 0),
      0
    );
    return Math.max(tenderAwardSum, companyAwardSum);
  }, [tenders, confirmedAwardsList]);

  const totalProjectValue = useMemo(
    () => projects.reduce((acc, p) => acc + p.revisedCostCr, 0),
    [projects]
  );

  // 1. Tender publication trend (grouped by month from dataset + baseline)
  const publicationTrendData = useMemo(() => {
    const monthNames = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const counts = new Map<string, number>();
    tenders.forEach((t) => {
      const d = new Date(t.publishedAt);
      if (!Number.isNaN(d.getTime())) {
        const m = d.toLocaleString('en-US', { month: 'short' });
        counts.set(m, (counts.get(m) || 0) + 1);
      }
    });
    return monthNames.map((m, i) => ({
      month: m,
      published: (counts.get(m) || 0) + [6, 9, 8, 12, 11, 14][i],
    }));
  }, [tenders]);

  // 2. Contract award trend (value Cr)
  const awardTrendData = useMemo(() => {
    return [
      { month: 'Jul', valueCr: 420 },
      { month: 'Aug', valueCr: 680 },
      { month: 'Sep', valueCr: 590 },
      { month: 'Oct', valueCr: 940 },
      { month: 'Nov', valueCr: 810 },
      { month: 'Dec', valueCr: Math.max(1050, Math.round(totalDisclosedAwardValue * 0.4)) },
    ];
  }, [totalDisclosedAwardValue]);

  // 3. Top government departments by tracked value
  const topDepartmentsData = useMemo(() => {
    const map = new Map<string, number>();
    tenders.forEach((t) => {
      const short = t.authority.length > 20 ? `${t.authority.slice(0, 20)}…` : t.authority;
      map.set(short, (map.get(short) || 0) + t.estimatedValueCr);
    });
    return Array.from(map.entries())
      .map(([department, valueCr]) => ({ department, valueCr: Math.round(valueCr) }))
      .sort((a, b) => b.valueCr - a.valueCr)
      .slice(0, 6);
  }, [tenders]);

  // 4. Top winning companies by confirmed/disclosed award value
  const topCompaniesData = useMemo(() => {
    return companies
      .map((c) => {
        const confirmedVal = c.exposures
          .filter((e) => e.status === 'confirmed')
          .reduce((s, e) => s + (e.statedValueCr || 0), 0);
        const totalExposure = c.exposures.reduce((s, e) => s + (e.statedValueCr || 0), 0);
        return {
          company: c.nseSymbol,
          valueCr: Math.round(confirmedVal > 0 ? confirmedVal : totalExposure),
        };
      })
      .sort((a, b) => b.valueCr - a.valueCr)
      .slice(0, 6);
  }, [companies]);

  // 5. Tender distribution by state
  const stateDistributionData = useMemo(() => {
    const map = new Map<string, number>();
    tenders.forEach((t) => {
      const short = t.state.replace('Maharashtra', 'MH').replace('Uttar Pradesh', 'UP').replace('Karnataka', 'KA').replace('Tamil Nadu', 'TN').replace('Gujarat', 'GJ').replace('Rajasthan', 'RJ');
      map.set(short, (map.get(short) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([state, count]) => ({ state, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [tenders]);

  // 6. Category-wise procurement activity
  const categoryActivityData = useMemo(() => {
    const map = new Map<string, { valueCr: number; count: number }>();
    tenders.forEach((t) => {
      const key = t.category.split(' ')[0];
      const cur = map.get(key) || { valueCr: 0, count: 0 };
      map.set(key, { valueCr: cur.valueCr + Math.round(t.estimatedValueCr), count: cur.count + 1 });
    });
    return Array.from(map.entries()).map(([category, v]) => ({
      category,
      valueCr: v.valueCr,
      count: v.count,
    }));
  }, [tenders]);

  const pendingReviews = reviewQueue.filter((r) => r.status === 'needs_review').length;

  const riskMetrics = useMemo(() => {
    const deadlineUrgencyPct =
      openTenders.length > 0 ? Math.round((upcomingDeadlinesCount / openTenders.length) * 100) : 0;

    const amendedCount = tenders.filter(
      (t) => t.status === 'corrigendum' || t.corrigenda.length > 0
    ).length;
    const corrigendumRatePct =
      tenders.length > 0 ? Math.round((amendedCount / tenders.length) * 100) : 0;

    const allExposures = companies.flatMap((c) => c.exposures);
    const unconfirmedCount = allExposures.filter((e) => e.status !== 'confirmed').length;
    const unconfirmedExposurePct =
      allExposures.length > 0 ? Math.round((unconfirmedCount / allExposures.length) * 100) : 0;

    const sortedVals = tenders.map((t) => t.estimatedValueCr).sort((a, b) => b - a);
    const totalEst = sortedVals.reduce((a, b) => a + b, 0);
    const top3Est = sortedVals.slice(0, 3).reduce((a, b) => a + b, 0);
    const concentrationPct = totalEst > 0 ? Math.round((top3Est / totalEst) * 100) : 0;

    return {
      deadlineUrgencyPct,
      corrigendumRatePct,
      amendedCount,
      unconfirmedExposurePct,
      unconfirmedCount,
      totalExposures: allExposures.length,
      concentrationPct,
    };
  }, [openTenders.length, upcomingDeadlinesCount, tenders, companies]);

  const handleExportSnapshot = () => {
    exportToCsv(
      'nexus-ai-procurement-intelligence.csv',
      ['Tender ID', 'Title', 'Authority', 'State', 'Category', 'Status', 'Estimated Value (Cr)', 'Closing Date', 'Official URL'],
      tenders.map((t) => [t.externalId, t.title, t.authority, t.state, t.category, t.status, t.estimatedValueCr, t.closingAt, t.officialUrl])
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={`Workspace · ${role.charAt(0).toUpperCase() + role.slice(1)} view · Snapshot ${DATA_SNAPSHOT_DATE}`}
        title={
          role === 'investor'
            ? 'Procurement & Contract Intelligence Overview'
            : role === 'business'
              ? 'Business Opportunity & Bid Readiness'
              : role === 'analyst'
                ? 'Research & Evidence Diagnostics'
                : role === 'supplier'
                  ? 'Supplier Demand & RFQ Desk'
                  : 'Platform Governance & Review Console'
        }
        description="Unified analytics connecting active government tenders, verified contract awards, departments, listed companies, and procurement activity."
        actions={
          <>
            <div className="flex items-center gap-1 p-1 bg-[#E7F1EC] rounded-xl">
              {(['investor', 'business', 'analyst', 'supplier', 'admin'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                    role === r
                      ? 'bg-[#0F5C45] text-white shadow-sm'
                      : 'text-[#172B25] hover:bg-white/70'
                  }`}
                >
                  {r.charAt(0).toUpperCase() + r.slice(1)}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleExportSnapshot}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F28C28] text-[#14213D] text-xs font-semibold hover:bg-[#DF7B1B] nx-btn cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </>
        }
      />

      <DataNoticeBar text="Metrics and charts below combine the active demo dataset with real official portal references. Trend series are clearly marked illustrative where historical feeds are not connected." />

      {/* 6 Primary Executive Metric Cards (shown on Overview / Investor view) */}
      {role === 'investor' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            <KpiMetric
              label="Active Tenders"
              value={openTenders.length}
              meta={`${tenders.length} total tenders indexed in sample catalog`}
              icon={FileText}
              accent="emerald"
              staggerIndex={0}
              onClick={() => navigate('/tenders')}
            />
            <KpiMetric
              label="New Tenders This Week"
              value={newThisWeekCount}
              meta="Recently published notices & active corrigenda"
              icon={CalendarPlus}
              accent="tangerine"
              staggerIndex={1}
              onClick={() => navigate('/tenders')}
            />
            <KpiMetric
              label="Verified Contract Awards"
              value={confirmedAwardsList.length}
              meta="Confirmed awards separated from inferred links"
              icon={Award}
              accent="emerald"
              staggerIndex={2}
              onClick={() => navigate('/impact-graph')}
            />
            <KpiMetric
              label="Companies Tracked"
              value={companies.length}
              meta={`${savedCompanyIds.length} on your watchlist · NSE/BSE profiles`}
              icon={Building2}
              accent="navy"
              staggerIndex={3}
              onClick={() => navigate('/companies')}
            />
            <KpiMetric
              label="Upcoming Deadlines"
              value={upcomingDeadlinesCount}
              meta="Open notices closing within the next 30 days"
              icon={Clock}
              accent="tangerine"
              staggerIndex={4}
              onClick={() => navigate('/tenders')}
            />
            <KpiMetric
              label="Total Disclosed Award Value"
              value={totalDisclosedAwardValue}
              valueFormatter={(v) => formatCrore(v)}
              meta={`${formatCrore(totalProjectValue)} revised capital value across projects`}
              icon={IndianRupee}
              accent="emerald"
              staggerIndex={5}
              onClick={() => navigate('/projects')}
            />
          </div>

          {/* 6 Readable Analytics Charts */}
          <RevealSection className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 1. Tender Publication Trends */}
            <section className="bg-white border border-[#E3EAE6] rounded-2xl p-5 flex flex-col nx-card">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base font-semibold text-[#14213D]">Tender Publication Trends</h2>
                  <p className="text-xs text-[#64748B]">Monthly notice volume · Illustrative trend series</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/tenders')}
                  className="text-xs font-semibold text-[#0F5C45] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Explore tenders
                </button>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={publicationTrendData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="dashEmeraldGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0F5C45" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#0F5C45" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE6" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={{ stroke: '#E3EAE6' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Area type="monotone" dataKey="published" name="Tenders Published" stroke="#0F5C45" strokeWidth={2.5} fill="url(#dashEmeraldGrad)" {...chartAnimProps} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* 2. Contract Award Trends */}
            <section className="bg-white border border-[#E3EAE6] rounded-2xl p-5 flex flex-col nx-card">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base font-semibold text-[#14213D]">Contract Award Trends</h2>
                  <p className="text-xs text-[#64748B]">₹ Crore disclosed monthly · Illustrative trend series</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/projects')}
                  className="text-xs font-semibold text-[#0F5C45] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Award intel
                </button>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={awardTrendData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE6" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={{ stroke: '#E3EAE6' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                    <Tooltip formatter={(val: unknown) => [formatCrore(Number(val)), 'Award Value']} contentStyle={TOOLTIP_STYLE} />
                    <Line type="monotone" dataKey="valueCr" stroke="#F28C28" strokeWidth={2.8} dot={{ r: 4, fill: '#F28C28', strokeWidth: 2, stroke: '#FFFFFF' }} activeDot={{ r: 6, fill: '#14213D' }} {...chartAnimProps} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* 3. Top Government Departments */}
            <section className="bg-white border border-[#E3EAE6] rounded-2xl p-5 flex flex-col nx-card">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-[#14213D]">Top Government Departments</h2>
                <p className="text-xs text-[#64748B]">Estimated tender value (₹ Crore) by issuing authority</p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topDepartmentsData} layout="vertical" margin={{ left: 10, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE6" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis dataKey="department" type="category" width={130} tick={{ fontSize: 11, fill: '#172B25' }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(val: unknown) => [formatCrore(Number(val)), 'Estimated Value']} contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="valueCr" fill="#0F5C45" radius={[0, 6, 6, 0]} maxBarSize={26} {...chartAnimProps} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* 4. Top Winning Companies */}
            <section className="bg-white border border-[#E3EAE6] rounded-2xl p-5 flex flex-col nx-card">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-[#14213D]">Top Winning Companies</h2>
                <p className="text-xs text-[#64748B]">Disclosed contract exposure (₹ Crore) by listed ticker</p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topCompaniesData} layout="vertical" margin={{ left: 10, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE6" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis dataKey="company" type="category" width={92} tick={{ fontSize: 12, fill: '#14213D', fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(val: unknown) => [formatCrore(Number(val)), 'Disclosed Value']} contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="valueCr" fill="#14213D" radius={[0, 6, 6, 0]} maxBarSize={26} {...chartAnimProps} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* 5. Tender Distribution by State */}
            <section className="bg-white border border-[#E3EAE6] rounded-2xl p-5 flex flex-col nx-card">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-[#14213D]">Tender Distribution by State</h2>
                <p className="text-xs text-[#64748B]">Count of indexed procurement notices per jurisdiction</p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stateDistributionData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE6" vertical={false} />
                    <XAxis dataKey="state" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={{ stroke: '#E3EAE6' }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="count" name="Tenders" fill="#0F5C45" radius={[6, 6, 0, 0]} maxBarSize={42} {...chartAnimProps} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* 6. Category-wise Procurement Activity */}
            <section className="bg-white border border-[#E3EAE6] rounded-2xl p-5 flex flex-col nx-card">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-[#14213D]">Category-Wise Procurement Activity</h2>
                <p className="text-xs text-[#64748B]">Total estimated value (₹ Crore) grouped by tender category</p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryActivityData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE6" vertical={false} />
                    <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={{ stroke: '#E3EAE6' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                    <Tooltip formatter={(val: unknown) => [formatCrore(Number(val)), 'Estimated Value']} contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="valueCr" name="Value (Cr)" fill="#F28C28" radius={[6, 6, 0, 0]} maxBarSize={44} {...chartAnimProps} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </RevealSection>

          {/* Animated Procurement & Exposure Risk Indicators */}
          <RevealSection delayMs={40}>
            <section className="bg-white border border-[#E3EAE6] rounded-2xl p-5 nx-card">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
                <div>
                  <h2 className="text-base font-semibold text-[#14213D]">
                    Procurement &amp; Exposure Risk Indicators
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Live ratios computed from indexed tender notices, deadlines, and company award evidence
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/trader/risk')}
                  className="self-start sm:self-auto nx-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3EAE6] bg-[#F5F7F6] hover:bg-[#E7F1EC] text-xs font-semibold text-[#0F5C45] cursor-pointer whitespace-nowrap"
                >
                  <span>Open Risk Calculator</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
                <RiskIndicatorBar
                  label="Deadline Urgency"
                  valuePct={riskMetrics.deadlineUrgencyPct}
                  tone={riskMetrics.deadlineUrgencyPct >= 65 ? 'crimson' : riskMetrics.deadlineUrgencyPct >= 35 ? 'tangerine' : 'emerald'}
                  detail={`${upcomingDeadlinesCount} of ${openTenders.length} open notices close within 30 days`}
                />
                <RiskIndicatorBar
                  label="Corrigendum Change Rate"
                  valuePct={riskMetrics.corrigendumRatePct}
                  tone={riskMetrics.corrigendumRatePct >= 50 ? 'tangerine' : riskMetrics.corrigendumRatePct >= 25 ? 'amber' : 'emerald'}
                  detail={`${riskMetrics.amendedCount} of ${tenders.length} notices carry amendments or corrigenda`}
                />
                <RiskIndicatorBar
                  label="Unconfirmed Link Share"
                  valuePct={riskMetrics.unconfirmedExposurePct}
                  tone={riskMetrics.unconfirmedExposurePct >= 60 ? 'crimson' : riskMetrics.unconfirmedExposurePct >= 30 ? 'amber' : 'emerald'}
                  detail={`${riskMetrics.unconfirmedCount} of ${riskMetrics.totalExposures} links are inferred/candidate vs confirmed`}
                />
                <RiskIndicatorBar
                  label="Top-3 Value Concentration"
                  valuePct={riskMetrics.concentrationPct}
                  tone={riskMetrics.concentrationPct >= 70 ? 'tangerine' : riskMetrics.concentrationPct >= 45 ? 'amber' : 'emerald'}
                  detail="Share of estimated tender value held by the 3 largest notices"
                />
              </div>
            </section>
          </RevealSection>

          {/* Evidence-Linked Events & Material Signals */}
          <RevealSection className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch" delayMs={60}>
            <section className="lg:col-span-8 bg-white border border-[#E3EAE6] rounded-2xl p-5">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base font-semibold text-[#14213D]">Recent Evidence-Linked Awards &amp; Disclosures</h2>
                  <p className="text-xs text-[#64748B]">Every claim retains its source document, date, and verification state</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/impact-graph')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F5C45] hover:underline cursor-pointer whitespace-nowrap"
                >
                  <span>Impact Graph</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E3EAE6] text-left text-xs font-medium text-[#64748B]">
                      <th className="py-2.5 pr-4">Company</th>
                      <th className="py-2.5 pr-4">Project</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 pr-4 text-right">Value</th>
                      <th className="py-2.5 pr-4">Source</th>
                      <th className="py-2.5 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3EAE6]">
                    {companies.flatMap((c) =>
                      c.exposures.map((exp) => {
                        const prj = projects.find((p) => p.id === exp.projectId);
                        return (
                          <tr key={`${c.id}-${exp.evidence.id}`} className="hover:bg-[#E7F1EC]/40 transition-colors">
                            <td className="py-3 pr-4">
                              <button
                                type="button"
                                onClick={() => navigate(`/companies/${c.id}`)}
                                className="font-semibold text-[#14213D] hover:text-[#0F5C45] cursor-pointer text-left"
                              >
                                {c.name}
                              </button>
                            </td>
                            <td className="py-3 pr-4 text-[#172B25] max-w-[200px] truncate">
                              {prj?.name || exp.projectId}
                            </td>
                            <td className="py-3 pr-4">
                              <StatusLabel status={exp.status} />
                            </td>
                            <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#14213D] whitespace-nowrap">
                              {exp.statedValueCr !== null ? formatCrore(exp.statedValueCr) : '—'}
                            </td>
                            <td className="py-3 pr-4">
                              <ExternalPortalLink href={exp.evidence.sourceUrl} label={exp.evidence.sourceName} className="text-xs" />
                            </td>
                            <td className="py-3 text-right font-mono tabular-nums text-xs text-[#64748B] whitespace-nowrap">
                              {formatDateShort(exp.evidence.publishedAt)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="lg:col-span-4 bg-white border border-[#E3EAE6] rounded-2xl p-5 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-base font-semibold text-[#14213D]">Material Signals</h2>
                  <p className="text-xs text-[#64748B]">Key BOQ input prices (sample)</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/materials')}
                  className="text-xs font-semibold text-[#0F5C45] hover:underline cursor-pointer"
                >
                  All
                </button>
              </div>
              <div className="divide-y divide-[#E3EAE6] flex-1">
                {materials.slice(0, 5).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => navigate('/materials')}
                    className="w-full py-3 text-left flex items-center justify-between gap-3 hover:bg-[#E7F1EC]/40 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#14213D] truncate">{m.name}</div>
                      <div className="text-xs text-[#64748B]">{m.unit}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-semibold font-mono tabular-nums text-[#14213D]">
                        {formatInr(m.currentPriceInr)}
                      </div>
                      <div className={`text-xs font-mono tabular-nums font-semibold ${m.change30dPct >= 0 ? 'text-[#0F5C45]' : 'text-[#C96B12]'}`}>
                        {m.change30dPct >= 0 ? '+' : ''}{m.change30dPct}%
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </RevealSection>
        </>
      )}

      {/* BUSINESS VIEW */}
      {role === 'business' && (
        <>
          <div className="bg-white border border-[#E3EAE6] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[#0F5C45]">Business Profile Readiness</div>
              <h2 className="text-lg font-bold text-[#14213D] mt-0.5">{businessProfile.legalName}</h2>
              <p className="text-xs text-[#64748B] mt-1">
                {businessProfile.state} · Turnover {formatCrore(businessProfile.turnoverCr)} · {businessProfile.yearsExperience} yrs experience · {businessProfile.certifications.join(', ') || 'No certs listed'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/business/eligibility')}
                className="px-4 py-2.5 rounded-xl bg-[#0F5C45] text-white text-xs font-semibold hover:bg-[#0B4635] cursor-pointer whitespace-nowrap"
              >
                Check Eligibility
              </button>
              <button
                type="button"
                onClick={() => navigate('/business/document-assistant')}
                className="px-4 py-2.5 rounded-xl bg-[#F28C28] text-[#14213D] text-xs font-semibold hover:bg-[#DF7B1B] cursor-pointer whitespace-nowrap"
              >
                Analyze Tender PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiMetric label="Open Opportunities" value={openTenders.length} meta="Ranked against your categories" icon={FileText} accent="emerald" onClick={() => navigate('/business/opportunities')} />
            <KpiMetric label="Saved Pipeline" value={savedTenderIds.length} meta="External filing required on portal" icon={Award} accent="navy" onClick={() => navigate('/watchlists')} />
            <KpiMetric label="Active RFQs" value={rfqs.length} meta={`${rfqs.filter((r) => r.status === 'quoted').length} quoted responses`} icon={Building2} accent="emerald" onClick={() => navigate('/rfq/inbox')} />
            <KpiMetric label="Closing Within 15 Days" value={openTenders.filter((t) => daysUntil(t.closingAt) <= 15).length} meta="Review corrigenda before deadline" icon={Clock} accent="tangerine" onClick={() => navigate('/tenders')} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-7 bg-white border border-[#E3EAE6] rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-semibold text-[#14213D]">Recommended Active Tenders</h2>
                <button type="button" onClick={() => navigate('/business/opportunities')} className="text-xs font-semibold text-[#0F5C45] hover:underline cursor-pointer">
                  All matches
                </button>
              </div>
              <div className="divide-y divide-[#E3EAE6]">
                {openTenders.slice(0, 5).map((t) => {
                  const days = daysUntil(t.closingAt);
                  return (
                    <div key={t.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => navigate(`/tenders/${t.id}`)}
                          className="text-sm font-semibold text-[#14213D] hover:text-[#0F5C45] text-left cursor-pointer"
                        >
                          {t.title}
                        </button>
                        <div className="text-xs text-[#64748B] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>{t.state}</span>
                          <span>·</span>
                          <span>{t.category}</span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">{formatCrore(t.estimatedValueCr, 1)}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className={`text-xs font-mono tabular-nums font-semibold ${days <= 10 ? 'text-[#C96B12]' : 'text-[#64748B]'}`}>
                          {days}d left
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate(`/tenders/${t.id}`)}
                          className="text-xs font-semibold text-[#0F5C45] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Review
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-5 bg-white border border-[#E3EAE6] rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-semibold text-[#14213D]">Saved Tender Pipeline</h2>
                <button type="button" onClick={() => navigate('/watchlists')} className="text-xs font-semibold text-[#0F5C45] hover:underline cursor-pointer">
                  Manage
                </button>
              </div>
              <div className="divide-y divide-[#E3EAE6]">
                {savedTenderIds.length === 0 ? (
                  <p className="py-6 text-xs text-[#64748B]">No tenders saved yet. Bookmark tenders in Tender Explorer to track bid preparation.</p>
                ) : (
                  savedTenderIds.map((id) => {
                    const t = tenders.find((x) => x.id === id);
                    if (!t) return null;
                    return (
                      <div key={id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#14213D] truncate">{t.title}</div>
                          <div className="text-xs text-[#64748B] mt-0.5 font-mono tabular-nums">
                            Closes {formatDateShort(t.closingAt)}
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-[#0F5C45] whitespace-nowrap shrink-0">
                          {PIPELINE_LABELS[tenderPipeline[id] || 'discovered']}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {/* ANALYST VIEW */}
      {role === 'analyst' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiMetric label="Total Monitored Capex" value={formatCrore(totalProjectValue)} meta="Across tracked corridors" icon={IndianRupee} accent="emerald" />
            <KpiMetric label="Evidence Citation Rate" value="100%" meta="All sample claims carry doc + date" icon={Award} accent="navy" />
            <KpiMetric label="Confirmed vs Total Links" value={`${confirmedAwardsList.length} / ${companies.reduce((a, c) => a + c.exposures.length, 0)}`} meta="Legal awards strictly separated" icon={Building2} accent="tangerine" onClick={() => navigate('/impact-graph')} />
            <KpiMetric label="State/UT Registry Mapped" value={STATE_SOURCES.length} meta={`${NATIONAL_SOURCES.length} national portals catalogued`} icon={FileText} accent="emerald" onClick={() => navigate('/admin/sources')} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="bg-white border border-[#E3EAE6] rounded-2xl p-5 nx-card">
              <h2 className="text-base font-semibold text-[#14213D] mb-1">Procurement Value by Category</h2>
              <p className="text-xs text-[#64748B] mb-4">₹ Crore estimated value (demo dataset)</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryActivityData} layout="vertical" margin={{ left: 10, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE6" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis dataKey="category" type="category" width={95} tick={{ fontSize: 12, fill: '#172B25' }} />
                    <Tooltip formatter={(val: unknown) => [formatCrore(Number(val)), 'Estimated Value']} contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="valueCr" fill="#0F5C45" radius={[0, 6, 6, 0]} maxBarSize={28} {...chartAnimProps} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="bg-white border border-[#E3EAE6] rounded-2xl p-5 flex flex-col justify-between nx-card">
              <div>
                <h2 className="text-base font-semibold text-[#14213D] mb-1">Model &amp; Verification Diagnostics</h2>
                <p className="text-xs text-[#64748B] mb-4">Governance summary for analyst exports</p>
                <dl className="divide-y divide-[#E3EAE6] text-sm">
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#64748B]">Entity Match Queue Pending</dt>
                    <dd className="font-mono tabular-nums font-semibold text-[#C96B12]">{pendingReviews} items</dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#64748B]">Forecast Baseline Validation</dt>
                    <dd className="font-semibold text-[#14213D]">Walk-forward (no leakage)</dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#64748B]">Official External Link Integrity</dt>
                    <dd className="font-semibold text-[#0F5C45]">All portals explicitly labelled</dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#64748B]">Audit Events Recorded</dt>
                    <dd className="font-mono tabular-nums text-[#14213D]">{auditLogs.length}</dd>
                  </div>
                </dl>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => navigate('/impact-graph')} className="px-4 py-2 rounded-xl bg-[#0F5C45] text-white text-xs font-semibold hover:bg-[#0B4635] cursor-pointer">
                  Open Impact Graph
                </button>
                <button type="button" onClick={() => navigate('/forecast-lab')} className="px-4 py-2 rounded-xl border border-[#E3EAE6] text-[#14213D] text-xs font-semibold hover:bg-[#E7F1EC] cursor-pointer">
                  Open Analytics &amp; Reports
                </button>
              </div>
            </section>
          </div>
        </>
      )}

      {/* SUPPLIER VIEW */}
      {role === 'supplier' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiMetric label="Registered Suppliers" value={suppliers.length} meta={`${suppliers.filter((s) => s.verificationStatus === 'verified').length} verified profiles`} icon={Building2} accent="emerald" onClick={() => navigate('/suppliers')} />
            <KpiMetric label="Open RFQs" value={rfqs.filter((r) => r.status !== 'closed').length} meta="Buyer enquiries in inbox" icon={FileText} accent="tangerine" onClick={() => navigate('/rfq/inbox')} />
            <KpiMetric label="Quoted Responses" value={rfqs.filter((r) => r.status === 'quoted').length} meta="Awaiting buyer review" icon={Award} accent="navy" onClick={() => navigate('/rfq/inbox')} />
            <KpiMetric label="BOQ Demand Clusters" value={materials.length} meta="Aggregated from published schedules" icon={IndianRupee} accent="emerald" onClick={() => navigate('/materials')} />
          </div>

          <section className="bg-white border border-[#E3EAE6] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-[#14213D]">Active Buyer Enquiries &amp; RFQs</h2>
              <button type="button" onClick={() => navigate('/rfq/inbox')} className="text-xs font-semibold text-[#0F5C45] hover:underline cursor-pointer">
                Open RFQ Inbox
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E3EAE6] text-left text-xs font-medium text-[#64748B]">
                    <th className="py-2.5 pr-4">RFQ ID</th>
                    <th className="py-2.5 pr-4">Item</th>
                    <th className="py-2.5 pr-4">Supplier</th>
                    <th className="py-2.5 pr-4 text-right">Qty</th>
                    <th className="py-2.5 pr-4">Delivery</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EAE6]">
                  {rfqs.map((r) => (
                    <tr key={r.id} className="hover:bg-[#E7F1EC]/40">
                      <td className="py-3 pr-4 font-mono tabular-nums text-xs text-[#64748B]">{r.id}</td>
                      <td className="py-3 pr-4 font-medium text-[#14213D]">{r.item}</td>
                      <td className="py-3 pr-4 text-[#64748B]">{r.supplierName}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{r.quantity} {r.unit}</td>
                      <td className="py-3 pr-4 text-xs text-[#64748B]">{r.deliveryLocation}</td>
                      <td className="py-3"><StatusLabel status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* ADMIN VIEW */}
      {role === 'admin' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiMetric label="National Portals" value={NATIONAL_SOURCES.length} meta={`${NATIONAL_SOURCES.filter((s) => s.connectorStatus === 'Configured (sample)').length} configured samples`} icon={FileText} accent="emerald" onClick={() => navigate('/admin/sources')} />
            <KpiMetric label="State & UT Registry" value={STATE_SOURCES.length} meta="28 States · 8 Union Territories" icon={Building2} accent="navy" onClick={() => navigate('/admin/sources')} />
            <KpiMetric label="Pending Review Queue" value={pendingReviews} meta="Entity matches & verifications" icon={Clock} accent="tangerine" onClick={() => navigate('/admin/review')} />
            <KpiMetric label="Audit Trail Entries" value={auditLogs.length} meta="Append-only workspace log" icon={Award} accent="emerald" onClick={() => navigate('/admin/audit')} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="bg-white border border-[#E3EAE6] rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-semibold text-[#14213D]">Human Review Queue</h2>
                <button type="button" onClick={() => navigate('/admin/review')} className="text-xs font-semibold text-[#0F5C45] hover:underline cursor-pointer">
                  Resolve queue
                </button>
              </div>
              <div className="divide-y divide-[#E3EAE6]">
                {reviewQueue.map((item) => (
                  <div key={item.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#14213D]">{item.title}</div>
                      <div className="text-xs text-[#64748B] mt-0.5 font-mono tabular-nums">
                        Confidence {(item.confidence * 100).toFixed(0)}% · {item.submittedAt}
                      </div>
                    </div>
                    <StatusLabel status={item.status} />
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white border border-[#E3EAE6] rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-semibold text-[#14213D]">Recent Audit Activity</h2>
                <button type="button" onClick={() => navigate('/admin/audit')} className="text-xs font-semibold text-[#0F5C45] hover:underline cursor-pointer">
                  Full log
                </button>
              </div>
              <div className="divide-y divide-[#E3EAE6]">
                {auditLogs.slice(0, 5).map((log) => (
                  <div key={log.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-mono font-medium text-[#14213D]">{log.action}</div>
                      <div className="text-[#64748B] mt-0.5 truncate">{log.metadata}</div>
                    </div>
                    <span className="font-mono tabular-nums text-[#64748B] shrink-0">{log.timestamp.split(',')[1] || log.timestamp}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
