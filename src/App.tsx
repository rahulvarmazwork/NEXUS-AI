import React from 'react';
import { AuthProvider } from './context/AuthContext';
import { NexusProvider, useNexus } from './context/NexusContext';
import { AppShell } from './components/layout/AppShell';
import { CookieConsentBanner } from './components/ui/CookieConsentBanner';
import { AuthGate } from './components/auth/AuthGate';
import { AuthPage } from './pages/AuthPages';
import { AccountPage } from './pages/AccountPage';
import { WorkspacePage } from './pages/WorkspacePage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { LandingPage } from './pages/LandingPage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { TendersPage } from './pages/TendersPage';
import { OpportunitiesPage } from './pages/OpportunitiesPage';
import { EligibilityPage } from './pages/EligibilityPage';
import { DocumentAssistantPage } from './pages/DocumentAssistantPage';
import { QuotationsPage } from './pages/QuotationsPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { RfqInboxPage } from './pages/RfqInboxPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { MaterialsPage } from './pages/MaterialsPage';
import { ImpactGraphPage } from './pages/ImpactGraphPage';
import { ForecastLabPage } from './pages/ForecastLabPage';
import { AlertsPage, WatchlistsPage } from './pages/PersonalPages';
import {
  AuditTrailAdminPage,
  ReviewQueueAdminPage,
  SourcesAdminPage,
} from './pages/AdminPages';
import { TraderTerminalPage } from './pages/trader/TraderTerminalPage';
import { TraderChartsPage } from './pages/trader/TraderChartsPage';
import { FiiDiiPage } from './pages/trader/FiiDiiPage';
import { FnoPage } from './pages/trader/FnoPage';
import { ScannerAndNewsPage } from './pages/trader/ScannerAndNewsPage';
import { RiskCalculatorPage } from './pages/trader/RiskCalculatorPage';
import { PortfolioJournalPage } from './pages/trader/PortfolioJournalPage';
import { AiTradingAssistantPage } from './pages/trader/AiTradingAssistantPage';

function NexusRouter() {
  const { route } = useNexus();
  const [rawPath, queryStr = ''] = route.split('?');
  const path = rawPath || '/dashboard';
  const params = new URLSearchParams(queryStr);

  if (path === '/' || path === '/dashboard') {
    return <DashboardPage />;
  }
  if (path === '/projects') {
    return <ProjectsPage />;
  }
  if (path.startsWith('/projects/')) {
    return <ProjectsPage selectedId={path.slice('/projects/'.length)} />;
  }
  if (path === '/tenders') {
    return <TendersPage />;
  }
  if (path.startsWith('/tenders/')) {
    return <TendersPage selectedId={path.slice('/tenders/'.length)} />;
  }
  if (path === '/business/opportunities') {
    return <OpportunitiesPage />;
  }
  if (path === '/business/eligibility') {
    return <EligibilityPage initialTenderId={params.get('tender') || undefined} />;
  }
  if (path === '/business/document-assistant') {
    return <DocumentAssistantPage />;
  }
  if (path === '/business/quotations') {
    return <QuotationsPage />;
  }
  if (path === '/suppliers') {
    return <SuppliersPage />;
  }
  if (path.startsWith('/suppliers/')) {
    return <SuppliersPage selectedId={path.slice('/suppliers/'.length)} />;
  }
  if (path === '/rfq/inbox') {
    return <RfqInboxPage />;
  }
  if (path === '/companies') {
    return <CompaniesPage />;
  }
  if (path.startsWith('/companies/')) {
    return <CompaniesPage selectedId={path.slice('/companies/'.length)} />;
  }
  if (path === '/materials') {
    return <MaterialsPage />;
  }
  if (path === '/impact-graph') {
    return <ImpactGraphPage />;
  }
  if (path === '/forecast-lab') {
    return <ForecastLabPage />;
  }
  if (path === '/trader/terminal') {
    return <TraderTerminalPage initialSymbol={params.get('symbol') || undefined} />;
  }
  if (path === '/trader/charts') {
    return <TraderChartsPage initialSymbol={params.get('symbol') || undefined} />;
  }
  if (path === '/trader/institutional') {
    return <FiiDiiPage />;
  }
  if (path === '/trader/fno') {
    return <FnoPage />;
  }
  if (path === '/trader/scanner') {
    return (
      <ScannerAndNewsPage
        initialTab={params.get('tab') === 'news' ? 'news' : 'scanner'}
      />
    );
  }
  if (path === '/trader/risk') {
    const entryParam = params.get('entry');
    const parsedEntry = entryParam ? Number(entryParam) : NaN;
    return (
      <RiskCalculatorPage
        initialEntry={Number.isFinite(parsedEntry) && parsedEntry > 0 ? parsedEntry : undefined}
      />
    );
  }
  if (path === '/trader/portfolio') {
    return <PortfolioJournalPage />;
  }
  if (path === '/trader/assistant') {
    return <AiTradingAssistantPage initialSymbol={params.get('symbol') || undefined} />;
  }
  if (path === '/watchlists') {
    return <WatchlistsPage />;
  }
  if (path === '/alerts') {
    return <AlertsPage />;
  }
  if (path === '/account') {
    return (
      <AuthGate
        title="Sign in to access your account"
        description="View your profile, security settings, MFA setup, connected Google account, and active sessions."
      >
        <AccountPage />
      </AuthGate>
    );
  }
  if (path === '/workspace') {
    return (
      <AuthGate
        title="Sign in to open your private workspace"
        description="Your saved tenders, followed companies, uploaded documents, watchlists, and research notes are stored privately per account."
      >
        <WorkspacePage />
      </AuthGate>
    );
  }
  if (path === '/admin/users') {
    return (
      <AuthGate
        allowedRoles={['administrator']}
        title="Administrator sign in required"
        description="User management, role assignment, and account deletion approvals are restricted to Administrators."
      >
        <AdminUsersPage />
      </AuthGate>
    );
  }
  if (path === '/admin/sources') {
    return (
      <AuthGate
        allowedRoles={['administrator']}
        title="Administrator sign in required"
        description="Source registry controls are restricted to Administrators."
      >
        <SourcesAdminPage />
      </AuthGate>
    );
  }
  if (path === '/admin/review') {
    return (
      <AuthGate
        allowedRoles={['reviewer', 'administrator']}
        title="Reviewer or Administrator access required"
        description="Entity match and verification review queues require Reviewer or Administrator privileges."
      >
        <ReviewQueueAdminPage />
      </AuthGate>
    );
  }
  if (path === '/admin/audit') {
    return (
      <AuthGate
        allowedRoles={['reviewer', 'administrator']}
        title="Reviewer or Administrator access required"
        description="System audit trails require Reviewer or Administrator privileges."
      >
        <AuditTrailAdminPage />
      </AuthGate>
    );
  }

  return <DashboardPage />;
}

function AppContent() {
  const { route } = useNexus();
  const [rawPath, queryStr = ''] = route.split('?');
  const path = rawPath || '/dashboard';
  const params = new URLSearchParams(queryStr);
  const tokenParam = params.get('token') || undefined;

  if (path === '/' || path === '/landing') return <LandingPage />;
  if (path === '/privacy') return <PrivacyPolicyPage />;
  if (path === '/login') return <AuthPage mode="login" tokenParam={tokenParam} />;
  if (path === '/register') return <AuthPage mode="register" tokenParam={tokenParam} />;
  if (path === '/forgot-password') return <AuthPage mode="forgot" tokenParam={tokenParam} />;
  if (path === '/reset-password') return <AuthPage mode="reset" tokenParam={tokenParam} />;
  if (path === '/verify-email') return <AuthPage mode="verify" tokenParam={tokenParam} />;
  if (path === '/setup-admin') return <AuthPage mode="bootstrap" tokenParam={tokenParam} />;

  return (
    <AppShell>
      <NexusRouter />
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NexusProvider>
        <AppContent />
        <CookieConsentBanner />
      </NexusProvider>
    </AuthProvider>
  );
}
