import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts';
import {
  ArrowRight,
  Award,
  BarChart3,
  Building2,
  CheckCircle2,
  Compass,
  FileSearch,
  Layers,
  Menu,
  Radar,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { useAuth } from '../../context/AuthContext';
import { NATIONAL_SOURCES, STATE_SOURCES } from '../../data/sourcesRegistry';
import { formatCrore } from '../../utils/formatters';
import { LiveClock } from '../../components/common/LiveClock';
import { ContinueWithGoogleButton } from '../../components/auth/ContinueWithGoogleButton';
import { AnimatedNumber, RevealSection } from '../../components/common/MotionPrimitives';

export function LandingPage() {
  const { navigate, notify, tenders, companies, projects } = useNexus();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const awarded = tenders.filter((t) => t.status === 'awarded').length;
    const confirmedAwards = companies.reduce(
      (sum, c) => sum + c.exposures.filter((e) => e.status === 'confirmed').length,
      0
    );
    const authorities = new Set([
      ...tenders.map((t) => t.authority),
      ...projects.map((p) => p.authority),
    ]).size;
    return {
      tendersTracked: tenders.length,
      verifiedAwards: Math.max(awarded, confirmedAwards),
      companiesAnalysed: companies.length,
      departmentsCovered: authorities + NATIONAL_SOURCES.length,
      totalProjectValue: projects.reduce((sum, p) => sum + p.revisedCostCr, 0),
    };
  }, [tenders, companies, projects]);

  const previewChartData = useMemo(
    () => [
      { period: 'Jul', tenders: 18, awards: 7 },
      { period: 'Aug', tenders: 24, awards: 11 },
      { period: 'Sep', tenders: 22, awards: 9 },
      { period: 'Oct', tenders: 31, awards: 15 },
      { period: 'Nov', tenders: 29, awards: 14 },
      { period: 'Dec', tenders: 38, awards: 18 },
    ],
    []
  );

  const features = [
    {
      index: '01',
      title: 'AI Tender Discovery',
      description: 'Search central and state tenders with deadline countdowns, EMD terms, BOQ lines, and verified official application portal links.',
      icon: Compass,
      path: '/tenders',
      accent: 'emerald' as const,
    },
    {
      index: '02',
      title: 'Contract Winner Intelligence',
      description: 'Trace awarded tenders back to contractors and listed companies while keeping confirmed awards separate from inferred links.',
      icon: Award,
      path: '/impact-graph',
      accent: 'tangerine' as const,
    },
    {
      index: '03',
      title: 'Company Intelligence',
      description: 'Evaluate order books, revenue growth, operating margins, and active government project exposure across listed infrastructure firms.',
      icon: Building2,
      path: '/companies',
      accent: 'navy' as const,
    },
    {
      index: '04',
      title: 'AI Document Analysis',
      description: 'Inspect tender notices and extract eligibility clauses, BOQ items, key dates, and page-cited checklists with zero cloud bill.',
      icon: FileSearch,
      path: '/business/document-assistant',
      accent: 'emerald' as const,
    },
    {
      index: '05',
      title: 'Competitor Tracking',
      description: 'Monitor supplier capabilities, verified vendor profiles, active buyer RFQs, and regional sourcing clusters side by side.',
      icon: Radar,
      path: '/suppliers',
      accent: 'tangerine' as const,
    },
    {
      index: '06',
      title: 'Advanced Analytics',
      description: 'Explore capital trends, sector allocations, scenario ranges, and risk sizing calculators with transparent source timestamps.',
      icon: BarChart3,
      path: '/forecast-lab',
      accent: 'navy' as const,
    },
  ];

  const scrollToSection = (id: string) => {
    setMobileOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-[#F5F7F6] text-[#172B25] flex flex-col">
      {/* Emerald Brand Header */}
      <header className="sticky top-0 z-40 bg-[#0F5C45] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="shrink-0">
              <rect width="28" height="28" rx="8" fill="#F28C28" />
              <path d="M8.5 19V9L14 15.5L19.5 9V19" stroke="#14213D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              NEXUS AI
            </span>
          </button>

          {/* Desktop nav links */}
          <nav aria-label="Landing Navigation" className="hidden lg:flex items-center gap-7 text-sm font-medium text-white/85">
            <button type="button" onClick={() => scrollToSection('features')} className="hover:text-white transition-colors whitespace-nowrap cursor-pointer">
              Product
            </button>
            <button type="button" onClick={() => scrollToSection('how-it-works')} className="hover:text-white transition-colors whitespace-nowrap cursor-pointer">
              Solutions
            </button>
            <button type="button" onClick={() => navigate('/dashboard')} className="hover:text-white transition-colors whitespace-nowrap cursor-pointer">
              Intelligence
            </button>
            <button type="button" onClick={() => scrollToSection('pricing')} className="hover:text-white transition-colors whitespace-nowrap cursor-pointer">
              Pricing
            </button>
            <button type="button" onClick={() => scrollToSection('about')} className="hover:text-white transition-colors whitespace-nowrap cursor-pointer">
              About
            </button>
          </nav>

          {/* Auth actions */}
          <div className="hidden sm:flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="nx-btn px-4 h-10 rounded-xl bg-[#F28C28] hover:bg-[#DF7B1B] text-[#14213D] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer shadow-sm"
              >
                Open Dashboard
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="px-3.5 h-10 rounded-xl text-sm font-medium text-white/90 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="nx-btn px-4 h-10 rounded-xl bg-[#F28C28] hover:bg-[#DF7B1B] text-[#14213D] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer shadow-sm"
                >
                  Get Started
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="sm:hidden p-2 rounded-xl text-white hover:bg-white/10 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile menu dropdown */}
        {mobileOpen && (
          <div className="sm:hidden bg-[#0B4635] border-t border-white/10 px-4 py-4 space-y-2 nx-dropdown-in">
            {[
              { label: 'Product', action: () => scrollToSection('features') },
              { label: 'Solutions', action: () => scrollToSection('how-it-works') },
              { label: 'Intelligence', action: () => { setMobileOpen(false); navigate('/dashboard'); } },
              { label: 'Pricing', action: () => scrollToSection('pricing') },
              { label: 'About', action: () => scrollToSection('about') },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className="w-full text-left py-2.5 px-3 rounded-xl text-sm font-medium text-white/90 hover:bg-white/10 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 border-t border-white/10 flex gap-2.5">
              <button
                type="button"
                onClick={() => { setMobileOpen(false); navigate('/login'); }}
                className="flex-1 h-10 rounded-xl bg-white/10 text-white text-sm font-medium cursor-pointer"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => { setMobileOpen(false); navigate(user ? '/dashboard' : '/register'); }}
                className="flex-1 h-10 rounded-xl bg-[#F28C28] text-[#14213D] text-sm font-semibold cursor-pointer"
              >
                {user ? 'Dashboard' : 'Get Started'}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section with Soft Emerald Gradient + Decorative Accents */}
      <section className="relative overflow-hidden nexus-hero-gradient text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#F28C28]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-24 w-96 h-96 rounded-full bg-white/10 blur-3xl"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Copy */}
          <div className="lg:col-span-6 space-y-6 nx-stagger-item" style={{ '--nx-i': 0 } as React.CSSProperties}>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#FFB870]">
              <span className="w-2 h-2 rounded-full bg-[#F28C28]" />
              <span>Evidence-Linked Procurement &amp; Market Intelligence</span>
            </div>

            <h1 className="font-display font-bold text-white text-3xl sm:text-4xl lg:text-[44px] leading-[1.12] tracking-tight">
              Government Tender Intelligence. Reimagined with AI.
            </h1>

            <p className="text-base sm:text-lg text-white/80 leading-relaxed max-w-xl">
              Discover government opportunities, analyse tender documents, track contract winners and understand your competitors — all in one intelligent platform.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="nx-btn inline-flex items-center justify-center gap-2 px-6 h-12 rounded-xl bg-[#F28C28] hover:bg-[#DF7B1B] text-[#14213D] text-sm font-semibold transition-colors cursor-pointer shadow-lg whitespace-nowrap"
              >
                <span>Explore Intelligence</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate(user ? '/workspace' : '/register')}
                className="nx-btn inline-flex items-center justify-center gap-2 px-6 h-12 rounded-xl bg-white/12 hover:bg-white/20 border border-white/25 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{user ? 'Open Workspace' : 'Get Started'}</span>
              </button>
            </div>

            {!user && (
              <div className="max-w-sm pt-1 space-y-2">
                <ContinueWithGoogleButton
                  variant="light"
                  onResult={(ok, err) => {
                    if (ok) {
                      setGoogleError(null);
                      notify('Signed in with Google');
                      navigate('/dashboard');
                    } else if (err && err !== 'Sign-in window closed.') {
                      setGoogleError(err);
                    }
                  }}
                />
                {googleError && (
                  <p role="alert" className="text-xs text-[#FFB870]">
                    {googleError}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-white/75">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#F28C28]" />
                Official portal links verified
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#F28C28]" />
                Zero-cost local mode built in
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#F28C28]" />
                28 States &amp; 8 UTs mapped
              </span>
            </div>
          </div>

          {/* Right Sophisticated Dashboard Preview */}
          <div className="lg:col-span-6 nx-modal-in">
            <div className="bg-white text-[#172B25] rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.28)] border border-white/20 overflow-hidden nx-card">
              <div className="px-5 py-3.5 border-b border-[#E3EAE6] bg-[#14213D] text-white flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Layers className="w-4 h-4 text-[#F28C28]" />
                  <span>NEXUS AI Intelligence Workspace</span>
                </div>
                <LiveClock variant="preview" />
              </div>

              <div className="p-5 space-y-5">
                {/* KPI Preview Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-[#F5F7F6] border border-[#E3EAE6] rounded-xl p-3">
                    <div className="text-[11px] font-medium text-[#64748B]">Active Tenders</div>
                    <div className="mt-1 text-lg font-bold tabular-nums text-[#14213D]">{stats.tendersTracked}</div>
                    <div className="mt-0.5 text-[10px] text-[#0F5C45] font-medium">Sample catalog</div>
                  </div>
                  <div className="bg-[#F5F7F6] border border-[#E3EAE6] rounded-xl p-3">
                    <div className="text-[11px] font-medium text-[#64748B]">Tracked Value</div>
                    <div className="mt-1 text-lg font-bold tabular-nums text-[#14213D]">{formatCrore(stats.totalProjectValue)}</div>
                    <div className="mt-0.5 text-[10px] text-[#DF7B1B] font-medium">Revised estimate</div>
                  </div>
                  <div className="bg-[#F5F7F6] border border-[#E3EAE6] rounded-xl p-3">
                    <div className="text-[11px] font-medium text-[#64748B]">States Mapped</div>
                    <div className="mt-1 text-lg font-bold tabular-nums text-[#14213D]">{STATE_SOURCES.length}</div>
                    <div className="mt-0.5 text-[10px] text-[#64748B]">Registry indexed</div>
                  </div>
                </div>

                {/* Live Trajectory Preview Chart */}
                <div className="border border-[#E3EAE6] rounded-xl p-4">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <div className="text-xs font-semibold text-[#14213D]">Publication &amp; Award Momentum</div>
                      <div className="text-[11px] text-[#64748B]">Illustrative monthly cadence · Emerald tenders / Tangerine awards</div>
                    </div>
                    <TrendingUp className="w-4 h-4 text-[#0F5C45] shrink-0" />
                  </div>
                  <div className="h-36 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={previewChartData} margin={{ top: 4, right: 6, left: 6, bottom: 0 }}>
                        <defs>
                          <linearGradient id="emeraldGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0F5C45" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#0F5C45" stopOpacity={0.02} />
                          </linearGradient>
                          <linearGradient id="tangerineGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#F28C28" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#F28C28" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="period" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#E3EAE6', fontSize: 11 }} />
                        <Area type="monotone" dataKey="tenders" name="Tenders" stroke="#0F5C45" strokeWidth={2} fill="url(#emeraldGrad)" />
                        <Area type="monotone" dataKey="awards" name="Awards" stroke="#F28C28" strokeWidth={2} fill="url(#tangerineGrad)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Live Notice Preview Rows */}
                <div className="border border-[#E3EAE6] rounded-xl divide-y divide-[#E3EAE6]">
                  {tenders.slice(0, 2).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => navigate(`/tenders/${t.id}`)}
                      className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 hover:bg-[#E7F1EC]/50 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#14213D] truncate">{t.title}</div>
                        <div className="text-[11px] text-[#64748B] truncate mt-0.5">
                          {t.state} · {t.category}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#0F5C45] shrink-0">
                        {formatCrore(t.estimatedValueCr, 1)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Statistics Strip (Real / Clearly Labelled Sample Counts) */}
      <section className="bg-white border-b border-[#E3EAE6]">
        <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-6">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F5C45]">
              Platform Dataset Coverage
            </h2>
            <span className="text-xs text-[#64748B]">
              Verified demo dataset counts · Linked to real official portals
            </span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            {[
              { label: 'Government Tenders Tracked', value: stats.tendersTracked, note: 'Sample notices indexed' },
              { label: 'Verified Contract Awards', value: stats.verifiedAwards, note: 'Confirmed evidence links' },
              { label: 'Companies Analysed', value: stats.companiesAnalysed, note: 'Listed infra profiles' },
              { label: 'Government Departments Covered', value: stats.departmentsCovered, note: 'Authorities & central portals' },
            ].map((stat) => (
              <div key={stat.label} className="space-y-1">
                <div className="font-display text-3xl sm:text-4xl font-bold tabular-nums text-[#14213D]">
                  <AnimatedNumber value={stat.value} />
                </div>
                <div className="text-sm font-semibold text-[#172B25]">{stat.label}</div>
                <div className="text-xs text-[#64748B]">{stat.note}</div>
              </div>
            ))}
          </div>
        </RevealSection>
      </section>

      {/* Features Section */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 w-full">
        <RevealSection>
          <div className="max-w-2xl mb-12 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F5C45]">Platform Capabilities</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14213D] tracking-tight">
              Built for clear procurement &amp; investment intelligence.
            </h2>
            <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
              Every module connects tender clauses, verified contract awards, corporate disclosures, and pricing tools with transparent data provenance.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feat) => {
              const Icon = feat.icon;
              const iconBox =
                feat.accent === 'tangerine'
                  ? 'bg-[#FFF3E6] text-[#DF7B1B]'
                  : feat.accent === 'navy'
                    ? 'bg-[#EEF2F7] text-[#14213D]'
                    : 'bg-[#E7F1EC] text-[#0F5C45]';
              return (
                <button
                  key={feat.index}
                  type="button"
                  onClick={() => navigate(feat.path)}
                  className="group text-left bg-white border border-[#E3EAE6] rounded-2xl p-6 shadow-[0_1px_2px_rgba(20,33,61,0.04)] nx-card flex flex-col justify-between gap-6 cursor-pointer"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${iconBox}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="font-mono text-xs text-[#64748B]">{feat.index}</span>
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-display text-lg font-semibold text-[#14213D] group-hover:text-[#0F5C45] transition-colors">
                        {feat.title}
                      </h3>
                      <p className="text-sm text-[#64748B] leading-relaxed">
                        {feat.description}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5C45] group-hover:translate-x-0.5 transition-transform">
                    <span>Open module</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </RevealSection>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-white border-y border-[#E3EAE6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <div className="max-w-2xl mb-12 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F5C45]">How It Works</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14213D] tracking-tight">
              Three calm steps from notice to decision.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                step: '01',
                title: 'Discover opportunities.',
                detail: 'Filter central and state tenders by sector, authority, budget, and closing date—with direct links to official portals for submission.',
              },
              {
                step: '02',
                title: 'Analyse documents and companies.',
                detail: 'Review eligibility clauses, BOQ estimates, historical contract winners, and listed-company exposure separated by verification level.',
              },
              {
                step: '03',
                title: 'Make informed business decisions.',
                detail: 'Build bid checklists, size financial risk, save tenders in your private workspace, and track deadlines with alerts.',
              },
            ].map((item) => (
              <div key={item.step} className="space-y-3 pt-4 border-t-2 border-[#0F5C45]">
                <div className="font-mono text-xs font-semibold text-[#DF7B1B]">{item.step}</div>
                <h3 className="font-display text-lg font-semibold text-[#14213D]">{item.title}</h3>
                <p className="text-sm text-[#64748B] leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing / Zero-Cost Architecture */}
      <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 w-full">
        <div className="max-w-2xl mb-10 space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F5C45]">Pricing &amp; Deployment</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14213D] tracking-tight">
            Zero-cost by default. Ready for enterprise scale.
          </h2>
          <p className="text-sm sm:text-base text-[#64748B]">
            NEXUS AI runs out of the box on a local zero-budget architecture with no mandatory subscriptions or surprise cloud charges.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E3EAE6] rounded-2xl p-7 shadow-[0_1px_2px_rgba(20,33,61,0.04)] flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0F5C45]">Community Local</div>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="font-display text-3xl font-bold tabular-nums text-[#14213D]">₹0</span>
                  <span className="text-xs text-[#64748B]">/ month</span>
                </div>
                <p className="mt-2 text-sm text-[#64748B]">For individual researchers, contractors, and analysts running locally.</p>
              </div>
              <ul className="space-y-2.5 text-sm text-[#172B25]">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#0F5C45] shrink-0" />Full tender explorer &amp; official portal links</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#0F5C45] shrink-0" />Trader intelligence &amp; risk calculator</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#0F5C45] shrink-0" />Private workspace with local SQLite accounts &amp; MFA</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#0F5C45] shrink-0" />Local deterministic document parser</li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => navigate('/register')}
              className="nx-btn w-full h-11 rounded-xl bg-[#0F5C45] hover:bg-[#0B4635] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Create Free Account
            </button>
          </div>

          <div className="bg-[#14213D] text-white rounded-2xl p-7 shadow-lg flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#FFB870]">Self-Hosted Team</div>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="font-display text-3xl font-bold">Custom</span>
                  <span className="text-xs text-white/70">bring your infra</span>
                </div>
                <p className="mt-2 text-sm text-white/75">For procurement teams connecting PostgreSQL, SMTP, Google OAuth, or licensed feeds.</p>
              </div>
              <ul className="space-y-2.5 text-sm text-white/90">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#F28C28] shrink-0" />Role-based approvals &amp; audit trails</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#F28C28] shrink-0" />Portable PostgreSQL schema included</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#F28C28] shrink-0" />Optional Google OAuth &amp; SMTP delivery</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#F28C28] shrink-0" />Self-hosted Ollama or licensed data adapters</li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="nx-btn w-full h-11 rounded-xl bg-[#F28C28] hover:bg-[#DF7B1B] text-[#14213D] text-sm font-semibold transition-colors cursor-pointer"
            >
              Explore Platform
            </button>
          </div>
        </div>
      </section>

      {/* About / Integrity Notice */}
      <section id="about" className="bg-[#E7F1EC] border-y border-[#D4E4DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#0F5C45]">
                <ShieldCheck className="w-4 h-4" />
                <span>About NEXUS AI</span>
              </div>
              <h3 className="font-display text-xl font-bold text-[#14213D]">
                Evidence first. Official portals always explicit.
              </h3>
              <p className="text-sm text-[#172B25]/85 leading-relaxed">
                NEXUS AI organises government projects, tender notices, supplier networks, and company exposure into one analytical workspace. Sample records are clearly labelled, inferred links stay separated from confirmed awards, and official bid submissions always take place on the issuing authority&apos;s portal.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/admin/sources')}
              className="nx-btn self-start md:self-center px-5 h-11 rounded-xl bg-white border border-[#D4E4DC] text-xs font-semibold text-[#0F5C45] hover:bg-[#0F5C45] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Inspect Data Sources
            </button>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-5">
          <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#14213D] tracking-tight max-w-3xl mx-auto">
            Turn Government Procurement Data Into Business Intelligence.
          </h2>
          <p className="text-sm sm:text-base text-[#64748B] max-w-xl mx-auto">
            Open the live intelligence workspace to browse tenders, explore contract awards, and analyse documents right away.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="nx-btn inline-flex items-center gap-2 px-7 h-12 rounded-xl bg-[#F28C28] hover:bg-[#DF7B1B] text-[#14213D] text-sm font-semibold transition-colors shadow-sm cursor-pointer whitespace-nowrap"
            >
              <span>Start Exploring</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-[#14213D] text-white/75">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5">
            <svg width="22" height="22" viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <rect width="28" height="28" rx="7" fill="#F28C28" />
              <path d="M8.5 19V9L14 15.5L19.5 9V19" stroke="#14213D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="font-display font-semibold text-white">NEXUS AI</span>
            <span className="text-white/50">· Government Tender Intelligence</span>
          </div>
          <div className="flex items-center gap-4 text-white/60">
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="hover:text-white underline underline-offset-4 cursor-pointer"
            >
              Privacy Policy
            </button>
            <span>Demo data clearly marked · Not legal or investment advice</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
