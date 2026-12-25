import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Award,
  BarChart3,
  Bell,
  Bookmark,
  Briefcase,
  Building2,
  Calculator,
  CandlestickChart,
  ChevronDown,
  ClipboardCheck,
  Compass,
  Database,
  FileSearch,
  FileSpreadsheet,
  FileText,
  FolderLock,
  GitBranch,
  HelpCircle,
  Home,
  Inbox,
  Landmark,
  LayoutDashboard,
  Layers,
  LogIn,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  Scale,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  Store,
  TrendingUp,
  User,
  Users,
  X,
} from 'lucide-react';
import { DATA_SNAPSHOT_DATE } from '../../data/mockDatabase';
import { TRADER_INSTRUMENTS } from '../../data/traderData';
import { useAuth, ROLE_LABELS, type AppRole } from '../../context/AuthContext';
import { useNexus } from '../../context/NexusContext';
import { LiveClock } from '../common/LiveClock';
import type { WorkspaceRole } from '../../types';

interface NavItem {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  allowedRoles?: AppRole[];
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Core Platform',
    items: [
      { label: 'Overview', path: '/dashboard', icon: LayoutDashboard },
      { label: 'Tender Explorer', path: '/tenders', icon: Compass },
      { label: 'Award Intelligence', path: '/projects', icon: Award },
      { label: 'Company Intelligence', path: '/companies', icon: Building2 },
      { label: 'Competitor Tracking', path: '/suppliers', icon: Store },
      { label: 'AI Document Assistant', path: '/business/document-assistant', icon: FileSearch },
      { label: 'Analytics & Reports', path: '/forecast-lab', icon: TrendingUp },
      { label: 'Saved Tenders', path: '/watchlists', icon: Bookmark },
      { label: 'Notifications', path: '/alerts', icon: Bell },
      { label: 'Team Workspace', path: '/workspace', icon: FolderLock },
      { label: 'Settings', path: '/account', icon: Settings },
    ],
  },
  {
    title: 'Procurement Tools',
    items: [
      { label: 'Opportunities', path: '/business/opportunities', icon: Activity },
      { label: 'Eligibility Checker', path: '/business/eligibility', icon: Scale },
      { label: 'Quotation Builder', path: '/business/quotations', icon: FileSpreadsheet },
      { label: 'RFQ Inbox', path: '/rfq/inbox', icon: Inbox },
      { label: 'Materials', path: '/materials', icon: Layers },
      { label: 'Impact Graph', path: '/impact-graph', icon: GitBranch },
    ],
  },
  {
    title: 'Trader Intelligence',
    items: [
      { label: 'Trader Terminal', path: '/trader/terminal', icon: BarChart3 },
      { label: 'Technical Charts', path: '/trader/charts', icon: CandlestickChart },
      { label: 'FII / DII Activity', path: '/trader/institutional', icon: ArrowLeftRight },
      { label: 'F&O Options Chain', path: '/trader/fno', icon: Layers },
      { label: 'Scanner & News', path: '/trader/scanner', icon: Radar },
      { label: 'Risk Calculator', path: '/trader/risk', icon: Calculator },
      { label: 'Portfolio & Journal', path: '/trader/portfolio', icon: Briefcase },
      { label: 'AI Trading Assistant', path: '/trader/assistant', icon: Sparkles },
    ],
  },
  {
    title: 'Admin',
    items: [
      { label: 'Manage Users', path: '/admin/users', icon: Users, allowedRoles: ['administrator'] },
      { label: 'Source Registry', path: '/admin/sources', icon: Database, allowedRoles: ['administrator'] },
      { label: 'Review Queue', path: '/admin/review', icon: ClipboardCheck, allowedRoles: ['reviewer', 'administrator'] },
      { label: 'Audit Trail', path: '/admin/audit', icon: ShieldAlert, allowedRoles: ['reviewer', 'administrator'] },
    ],
  },
];

const ROLE_OPTIONS: { value: WorkspaceRole; label: string }[] = [
  { value: 'investor', label: 'Investor' },
  { value: 'analyst', label: 'Analyst' },
  { value: 'business', label: 'Business' },
  { value: 'supplier', label: 'Supplier' },
  { value: 'admin', label: 'Admin' },
];

const SIDEBAR_STORE_KEY = 'nexus_sidebar_collapsed_v1';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading, logout } = useAuth();
  const {
    role,
    setRole,
    route,
    navigate,
    projects,
    tenders,
    companies,
    suppliers,
    materials,
    alertEvents,
    markAlertRead,
    markAllAlertsRead,
    reviewQueue,
    toast,
  } = useNexus();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_STORE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [alertsDrawerOpen, setAlertsDrawerOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORE_KEY, String(sidebarCollapsed));
    } catch {
      /* ignore */
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setAlertsDrawerOpen(false);
        setHelpOpen(false);
        setProfileMenuOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const unreadCount = useMemo(
    () => alertEvents.filter((e) => !e.read).length,
    [alertEvents]
  );

  const pendingReviews = useMemo(
    () => reviewQueue.filter((r) => r.status === 'needs_review').length,
    [reviewQueue]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: Array<{ type: string; title: string; subtitle: string; path: string }> = [];

    TRADER_INSTRUMENTS.forEach((inst) => {
      if (inst.symbol.toLowerCase().includes(q) || inst.name.toLowerCase().includes(q) || inst.sector.toLowerCase().includes(q)) {
        results.push({
          type: 'Market',
          title: `${inst.symbol} — ${inst.name}`,
          subtitle: `₹${inst.ltp.toLocaleString('en-IN')} (${inst.changePct >= 0 ? '+' : ''}${inst.changePct}%) · ${inst.verification}`,
          path: `/trader/terminal?symbol=${encodeURIComponent(inst.symbol)}`,
        });
      }
    });
    projects.forEach((p) => {
      if (p.name.toLowerCase().includes(q) || p.state.toLowerCase().includes(q) || p.authority.toLowerCase().includes(q) || p.externalId.toLowerCase().includes(q)) {
        results.push({ type: 'Project', title: p.name, subtitle: `${p.state} · ${p.stage}`, path: `/projects/${p.id}` });
      }
    });
    tenders.forEach((t) => {
      if (t.title.toLowerCase().includes(q) || t.externalId.toLowerCase().includes(q) || t.category.toLowerCase().includes(q) || t.state.toLowerCase().includes(q)) {
        results.push({ type: 'Tender', title: t.title, subtitle: `${t.externalId} · ${t.status}`, path: `/tenders/${t.id}` });
      }
    });
    companies.forEach((c) => {
      if (c.name.toLowerCase().includes(q) || c.nseSymbol.toLowerCase().includes(q) || c.sector.toLowerCase().includes(q)) {
        results.push({ type: 'Company', title: c.name, subtitle: `NSE: ${c.nseSymbol} · ${c.sector}`, path: `/companies/${c.id}` });
      }
    });
    suppliers.forEach((s) => {
      if (s.legalName.toLowerCase().includes(q) || s.city.toLowerCase().includes(q) || s.materials.some((m) => m.toLowerCase().includes(q))) {
        results.push({ type: 'Supplier', title: s.legalName, subtitle: `${s.city}, ${s.state}`, path: `/suppliers/${s.id}` });
      }
    });
    materials.forEach((m) => {
      if (m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q)) {
        results.push({ type: 'Material', title: m.name, subtitle: `${m.category} · ${m.unit}`, path: '/materials' });
      }
    });
    return results.slice(0, 8);
  }, [searchQuery, projects, tenders, companies, suppliers, materials]);

  const isActive = (path: string) => {
    const cleanRoute = route.split('?')[0];
    if (path === '/dashboard') return cleanRoute === '/dashboard';
    return cleanRoute === path || cleanRoute.startsWith(`${path}/`);
  };

  const handleNav = (path: string) => {
    navigate(path);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  };

  const renderBrandMark = () => (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="shrink-0">
      <rect width="28" height="28" rx="8" fill="#F28C28" />
      <path d="M8.5 19V9L14 15.5L19.5 9V19" stroke="#14213D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );

  const renderNavContent = (collapsed = false) => (
    <nav className={`flex-1 overflow-y-auto py-4 space-y-5 ${collapsed ? 'px-2' : 'px-3'}`} aria-label="Primary Navigation">
      {NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter(
          (item) => !item.allowedRoles || (user && item.allowedRoles.includes(user.role))
        );
        if (visibleItems.length === 0) return null;
        return (
          <div key={group.title}>
            {!collapsed && (
              <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">
                {group.title}
              </div>
            )}
            <ul className="space-y-0.5">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.path);
                const showReviewCount = item.path === '/admin/review' && pendingReviews > 0;
                const showUnread = item.path === '/alerts' && unreadCount > 0;
                return (
                  <li key={item.path}>
                    <button
                      type="button"
                      title={collapsed ? item.label : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      onClick={() => handleNav(item.path)}
                      className={`w-full flex items-center rounded-xl text-[13px] font-medium transition-all duration-150 cursor-pointer ${
                        collapsed ? 'justify-center px-0 py-2.5' : 'justify-between gap-2 px-3 py-2 text-left'
                      } ${
                        active
                          ? 'bg-[#19785C] text-white shadow-sm'
                          : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className={`flex items-center min-w-0 ${collapsed ? '' : 'gap-2.5'}`}>
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#F28C28]' : 'text-white/65'}`} />
                        {!collapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
                      </span>
                      {!collapsed && showReviewCount && (
                        <span className={`font-mono text-[11px] font-semibold nx-badge-pop ${active ? 'text-[#FFB870]' : 'text-white/75'}`}>
                          {pendingReviews}
                        </span>
                      )}
                      {!collapsed && showUnread && (
                        <span className={`font-mono text-[11px] font-semibold nx-badge-pop ${active ? 'text-[#FFB870]' : 'text-white/75'}`}>
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  const renderSidebarUserCard = (collapsed = false) => (
    <div className={`border-t border-white/10 shrink-0 ${collapsed ? 'p-2' : 'p-3.5'}`}>
      {user ? (
        <button
          type="button"
          onClick={() => handleNav('/account')}
          title={collapsed ? `${user.fullName} (${ROLE_LABELS[user.role]})` : undefined}
          className={`w-full flex items-center rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 transition-colors cursor-pointer ${
            collapsed ? 'justify-center p-2' : 'gap-2.5 p-2.5 text-left'
          }`}
        >
          {user.photoUrl ? (
            <img
              src={user.photoUrl}
              alt={user.fullName}
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/25"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#F28C28] text-[#14213D] text-xs font-bold flex items-center justify-center shrink-0">
              {(user.fullName || user.email).slice(0, 1).toUpperCase()}
            </div>
          )}
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">{user.fullName}</div>
              <div className="text-[11px] text-white/70 truncate">{ROLE_LABELS[user.role]}</div>
            </div>
          )}
        </button>
      ) : collapsed ? (
        <button
          type="button"
          onClick={() => handleNav('/login')}
          title="Sign In"
          aria-label="Sign In"
          className="w-full p-2.5 rounded-xl bg-[#F28C28] hover:bg-[#DF7B1B] text-[#14213D] flex items-center justify-center cursor-pointer transition-colors"
        >
          <LogIn className="w-4 h-4" />
        </button>
      ) : (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => handleNav('/register')}
            className="w-full py-2 px-3 rounded-xl bg-[#F28C28] hover:bg-[#DF7B1B] text-[#14213D] text-xs font-semibold transition-colors cursor-pointer"
          >
            Create Free Account
          </button>
          <button
            type="button"
            onClick={() => handleNav('/login')}
            className="w-full py-2 px-3 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-medium transition-colors cursor-pointer"
          >
            Sign In
          </button>
        </div>
      )}
      {!collapsed && (
        <div className="mt-2.5 px-1 space-y-1.5">
          <LiveClock variant="sidebar" />
          <div className="text-[11px] text-white/60 flex items-center justify-between">
            <span>Snapshot: {DATA_SNAPSHOT_DATE}</span>
            <button
              type="button"
              onClick={() => handleNav('/')}
              className="text-white/80 hover:text-white underline cursor-pointer"
            >
              Home
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F7F6] text-[#172B25] overflow-x-clip">
      {/* Deep Emerald Collapsible Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 bg-[#0F5C45] text-white border-r border-[#0B4635] z-30 transition-[width] duration-200 ${
          sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-64'
        }`}
      >
        <div className={`h-16 flex items-center border-b border-white/10 shrink-0 ${sidebarCollapsed ? 'px-3 justify-center' : 'px-5 justify-between'}`}>
          <button
            type="button"
            onClick={() => handleNav('/')}
            aria-label="NEXUS AI Home"
            className="flex items-center gap-2.5 cursor-pointer min-w-0"
          >
            {renderBrandMark()}
            {!sidebarCollapsed && (
              <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
                NEXUS AI
              </span>
            )}
          </button>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-lg text-white/70 hover:bg-white/10 hover:text-white cursor-pointer shrink-0 transition-colors"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="px-2 pt-3 flex justify-center shrink-0">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="p-2 rounded-lg text-white/80 hover:bg-white/10 hover:text-white cursor-pointer transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        {renderNavContent(sidebarCollapsed)}
        {renderSidebarUserCard(sidebarCollapsed)}
      </aside>

      {/* Mobile & Tablet Slide-Out Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div
            className="fixed inset-0 bg-[#14213D]/45 backdrop-blur-[2px] nx-backdrop-in"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#0F5C45] text-white flex flex-col z-10 h-full shadow-2xl nx-drawer-left">
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => handleNav('/')}
                className="flex items-center gap-2.5 cursor-pointer"
              >
                {renderBrandMark()}
                <span className="font-display text-lg font-bold tracking-tight text-white">NEXUS AI</span>
              </button>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-white/80 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-4 py-3 border-b border-white/10 shrink-0">
              <label htmlFor="mobile-workspace-role" className="block text-[11px] font-medium text-white/70 mb-1.5">
                Workspace Selector
              </label>
              <select
                id="mobile-workspace-role"
                value={role}
                onChange={(e) => {
                  setRole(e.target.value as WorkspaceRole);
                  setMobileMenuOpen(false);
                }}
                className="w-full h-10 px-3 text-xs font-medium text-white bg-[#0B4635] border border-white/20 rounded-xl focus:outline-none focus:border-[#F28C28]"
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="text-[#172B25] bg-white">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {renderNavContent(false)}
            {renderSidebarUserCard(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ${
          sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-64'
        }`}
      >
        {/* Clean White Top Navigation Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-[#E3EAE6] px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 max-w-xl">
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-[#172B25] hover:bg-[#E7F1EC] shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Global AI Search */}
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Global AI search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                placeholder="Search tenders, awards, companies, AI tools..."
                className="w-full h-10 pl-10 pr-4 text-sm bg-[#F5F7F6] border border-[#E3EAE6] rounded-xl text-[#172B25] placeholder:text-[#64748B] focus:outline-none focus:bg-white focus:border-[#0F5C45] transition-colors"
              />

              {searchFocused && searchQuery.trim().length >= 2 && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white border border-[#E3EAE6] rounded-2xl shadow-xl overflow-hidden z-40 nx-dropdown-in">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-[#64748B]">
                      No matching records for &ldquo;{searchQuery}&rdquo;.
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#E3EAE6] max-h-80 overflow-y-auto">
                      {searchResults.map((res, idx) => (
                        <li key={`${res.path}-${idx}`}>
                          <button
                            type="button"
                            onMouseDown={() => {
                              handleNav(res.path);
                              setSearchQuery('');
                            }}
                            className="w-full text-left px-4 py-2.5 hover:bg-[#E7F1EC]/50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-[#14213D] truncate">{res.title}</div>
                              <div className="text-xs text-[#64748B] truncate">{res.subtitle}</div>
                            </div>
                            <span className="text-xs font-medium text-[#0F5C45] shrink-0">{res.type}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Live Date & Time */}
            <LiveClock variant="header" />

            {/* Workspace Selector */}
            <label className="hidden md:flex items-center gap-2 text-xs text-[#64748B]">
              <span className="hidden xl:inline whitespace-nowrap">Workspace</span>
              <select
                aria-label="Switch workspace role"
                value={role}
                onChange={(e) => setRole(e.target.value as WorkspaceRole)}
                className="h-9 px-3 text-xs font-medium text-[#14213D] bg-white border border-[#E3EAE6] rounded-xl focus:outline-none focus:border-[#0F5C45] cursor-pointer"
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {/* Help Centre Button */}
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Help centre"
              title="Help centre"
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl border border-[#E3EAE6] bg-white text-[#64748B] hover:bg-[#E7F1EC]/60 hover:text-[#0F5C45] transition-colors cursor-pointer shrink-0"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            {/* Notifications Button */}
            <button
              type="button"
              onClick={() => setAlertsDrawerOpen(true)}
              aria-label={`Notifications (${unreadCount} unread)`}
              aria-expanded={alertsDrawerOpen}
              className="relative h-9 px-3 rounded-xl border border-[#E3EAE6] bg-white text-[#172B25] hover:bg-[#E7F1EC]/60 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Bell className="w-4 h-4 text-[#64748B]" />
              {unreadCount > 0 && (
                <span className="text-xs font-mono font-semibold text-[#DF7B1B] nx-badge-pop">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* User Profile Dropdown / Sign In CTA */}
            {!authLoading && user ? (
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-label={`Account menu (${user.fullName})`}
                  aria-expanded={profileMenuOpen}
                  className="h-9 pl-1.5 pr-2.5 rounded-xl border border-[#E3EAE6] bg-white hover:bg-[#E7F1EC]/60 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {user.photoUrl ? (
                    <img
                      src={user.photoUrl}
                      alt={user.fullName}
                      className="w-6 h-6 rounded-full object-cover shrink-0 border border-[#E3EAE6]"
                    />
                  ) : (
                    <span className="w-6 h-6 rounded-full bg-[#0F5C45] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      {(user.fullName || user.email).slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden md:inline text-xs font-medium text-[#14213D] max-w-[110px] truncate">
                    {user.fullName.split(' ')[0]}
                  </span>
                  <ChevronDown className="hidden md:block w-3.5 h-3.5 text-[#64748B]" />
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white border border-[#E3EAE6] rounded-2xl shadow-xl py-2 z-40 nx-dropdown-in">
                    <div className="px-4 py-2 border-b border-[#E3EAE6]">
                      <div className="text-sm font-semibold text-[#14213D] truncate">{user.fullName}</div>
                      <div className="text-xs text-[#64748B] truncate">{user.email}</div>
                      <div className="text-[11px] font-medium text-[#0F5C45] mt-0.5">{ROLE_LABELS[user.role]}</div>
                    </div>
                    <div className="py-1">
                      <button
                        type="button"
                        onClick={() => handleNav('/account')}
                        className="w-full px-4 py-2 text-left text-xs font-medium text-[#172B25] hover:bg-[#E7F1EC]/60 flex items-center gap-2 cursor-pointer"
                      >
                        <User className="w-3.5 h-3.5 text-[#64748B]" />
                        My Account &amp; Settings
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNav('/workspace')}
                        className="w-full px-4 py-2 text-left text-xs font-medium text-[#172B25] hover:bg-[#E7F1EC]/60 flex items-center gap-2 cursor-pointer"
                      >
                        <FolderLock className="w-3.5 h-3.5 text-[#64748B]" />
                        Team Workspace
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNav('/')}
                        className="w-full px-4 py-2 text-left text-xs font-medium text-[#172B25] hover:bg-[#E7F1EC]/60 flex items-center gap-2 cursor-pointer"
                      >
                        <Home className="w-3.5 h-3.5 text-[#64748B]" />
                        Landing Page
                      </button>
                    </div>
                    <div className="border-t border-[#E3EAE6] pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          setProfileMenuOpen(false);
                          await logout();
                          navigate('/');
                        }}
                        className="w-full px-4 py-2 text-left text-xs font-medium text-[#B91C1C] hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('/login')}
                aria-label="Sign in"
                className="h-9 px-3.5 rounded-xl bg-[#0F5C45] hover:bg-[#0B4635] text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}
          </div>
        </header>

        {/* Page Body with smooth route entrance */}
        <main className="flex-1 w-full max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-7 pb-20 lg:pb-10 min-w-0">
          <div key={route.split('?')[0]} className="nx-page-enter">
            {children}
          </div>
        </main>

        {/* Quiet Footer */}
        <footer className="hidden lg:flex items-center justify-between gap-4 px-8 py-4 border-t border-[#E3EAE6] bg-white text-xs text-[#64748B]">
          <span>NEXUS AI · Government Tender Intelligence &amp; Contract Analytics</span>
          <span>Data freshness: {DATA_SNAPSHOT_DATE} · Official portals required for bid submission</span>
        </footer>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-15 bg-white/95 backdrop-blur border-t border-[#E3EAE6] grid grid-cols-5"
      >
        {[
          { label: 'Overview', path: '/dashboard', icon: LayoutDashboard },
          { label: 'Tenders', path: '/tenders', icon: FileText },
          { label: 'Awards', path: '/projects', icon: Landmark },
          { label: 'Risk', path: '/trader/risk', icon: Calculator },
        ].map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => handleNav(item.path)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                active ? 'text-[#0F5C45]' : 'text-[#64748B]'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#0F5C45]' : ''}`} />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open full menu"
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#64748B] cursor-pointer"
        >
          <Menu className="w-4 h-4" />
          <span className="whitespace-nowrap">Menu</span>
        </button>
      </nav>

      {/* Alerts Slide-Over Drawer */}
      {alertsDrawerOpen && (
        <div role="dialog" aria-modal="true" aria-label="Notifications" className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-[#14213D]/40 backdrop-blur-[2px] nx-backdrop-in" onClick={() => setAlertsDrawerOpen(false)} />
          <div className="relative z-10 w-full max-w-md bg-white h-full border-l border-[#E3EAE6] flex flex-col nx-drawer-right">
            <div className="h-16 px-5 border-b border-[#E3EAE6] flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-base font-semibold text-[#14213D]">Notifications</h2>
                <p className="text-xs text-[#64748B]">{unreadCount} unread updates</p>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAlertsRead}
                    className="text-xs font-medium text-[#0F5C45] hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Close notifications"
                  onClick={() => setAlertsDrawerOpen(false)}
                  className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#E7F1EC] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#E3EAE6]">
              {alertEvents.map((ev) => (
                <div key={ev.id} className={`p-4 ${ev.read ? 'bg-white' : 'bg-[#E7F1EC]/50'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-sm font-medium text-[#14213D]">{ev.title}</div>
                    {!ev.read && (
                      <button
                        type="button"
                        onClick={() => markAlertRead(ev.id)}
                        className="text-[11px] font-medium text-[#0F5C45] hover:underline shrink-0 cursor-pointer"
                      >
                        Read
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#64748B] leading-relaxed">{ev.detail}</p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#64748B]">
                    <span className="font-mono">{ev.timestamp}</span>
                    {ev.linkRoute && (
                      <button
                        type="button"
                        onClick={() => {
                          setAlertsDrawerOpen(false);
                          navigate(ev.linkRoute!);
                        }}
                        className="font-medium text-[#0F5C45] hover:underline cursor-pointer"
                      >
                        Open record
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-[#E3EAE6] shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAlertsDrawerOpen(false);
                  navigate('/alerts');
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0F5C45] text-white text-sm font-medium hover:bg-[#0B4635] transition-colors cursor-pointer"
              >
                Manage Alert Rules
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help Centre Modal */}
      {helpOpen && (
        <div role="dialog" aria-modal="true" aria-label="Help Centre" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#14213D]/40 backdrop-blur-[2px] nx-backdrop-in" onClick={() => setHelpOpen(false)} />
          <div className="relative z-10 w-full max-w-lg bg-white border border-[#E3EAE6] rounded-2xl shadow-2xl overflow-hidden nx-modal-in">
            <div className="px-6 py-4 bg-[#0F5C45] text-white flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-white">NEXUS AI Help Centre</h2>
                <p className="text-xs text-white/75">Quick guide to procurement &amp; account workflows</p>
              </div>
              <button
                type="button"
                aria-label="Close help centre"
                onClick={() => setHelpOpen(false)}
                className="p-1.5 rounded-lg text-white/80 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm text-[#172B25]">
              <div className="space-y-1">
                <h3 className="font-semibold text-[#14213D]">1. Official Bid Filing</h3>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Every tender record shows its issuing portal URL. NEXUS AI helps you discover and analyse notices, while formal submissions always happen on the official government portal.
                </p>
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold text-[#14213D]">2. Confirmed vs Inferred Links</h3>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Contract awards and listed-company exposures are separated by verification status so you never mistake an inferred estimate for a confirmed award.
                </p>
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold text-[#14213D]">3. Zero-Cost Accounts &amp; MFA</h3>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Your private workspace, documents, and two-factor authentication run locally at ₹0 cost. Manage security and active sessions anytime under Settings.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E3EAE6]">
                <button
                  type="button"
                  onClick={() => { setHelpOpen(false); navigate('/tenders'); }}
                  className="px-4 py-2 rounded-xl bg-[#0F5C45] text-white text-xs font-medium hover:bg-[#0B4635] cursor-pointer"
                >
                  Open Tender Explorer
                </button>
                <button
                  type="button"
                  onClick={() => { setHelpOpen(false); navigate('/account'); }}
                  className="px-4 py-2 rounded-xl border border-[#E3EAE6] text-[#172B25] text-xs font-medium hover:bg-[#E7F1EC]/60 cursor-pointer"
                >
                  Account Settings
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-18 lg:bottom-6 left-3 right-3 sm:left-auto sm:right-6 z-50 px-4 py-2.5 rounded-xl bg-[#14213D] text-white text-xs font-medium shadow-lg text-center sm:text-left nx-alert-in"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
