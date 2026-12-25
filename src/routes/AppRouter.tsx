import React from 'react';
import { useNexus } from '../context/NexusContext';
import { AppShell } from '../components/layout/AppShell';
import { AuthGate } from '../components/auth/AuthGate';
import { AuthPage } from '../pages/Authentication/AuthPages';
import { AccountPage } from '../pages/Authentication/AccountPage';
import { WorkspacePage } from '../pages/Authentication/WorkspacePage';
import { LandingPage } from '../pages/Home/LandingPage';
import { PrivacyPolicyPage } from '../pages/Home/PrivacyPolicyPage';
import { DashboardPage } from '../pages/Dashboard/DashboardPage';
import { ProjectsPage } from '../pages/Tenders/ProjectsPage';
import { TendersPage } from '../pages/Tenders/TendersPage';
import { OpportunitiesPage } from '../pages/Tenders/OpportunitiesPage';
import { EligibilityPage } from '../pages/Tenders/EligibilityPage';
import { DocumentAssistantPage } from '../pages/Tenders/DocumentAssistantPage';
import { QuotationsPage } from '../pages/Tenders/QuotationsPage';
import { RfqInboxPage } from '../pages/Tenders/RfqInboxPage';
import { CompaniesPage } from '../pages/Companies/CompaniesPage';
import { SuppliersPage } from '../pages/Companies/SuppliersPage';
import { MaterialsPage } from '../pages/Companies/MaterialsPage';
import { ImpactGraphPage } from '../pages/Analytics/ImpactGraphPage';
import { ForecastLabPage } from '../pages/Analytics/ForecastLabPage';
import { AlertsPage, WatchlistsPage } from '../pages/Watchlist/PersonalPages';
import { AdminUsersPage } from '../pages/Settings/AdminUsersPage';
import {
  AuditTrailAdminPage,
  ReviewQueueAdminPage,
  SourcesAdminPage,
} from '../pages/Settings/AdminPages';
import { TraderTerminalPage } from '../pages/Trader/TraderTerminalPage';
import { TraderChartsPage } from '../pages/Trader/TraderChartsPage';
import { FiiDiiPage } from '../pages/Trader/FiiDiiPage';
import { FnoPage } from '../pages/Trader/FnoPage';
import { ScannerAndNewsPage } from '../pages/Trader/ScannerAndNewsPage';
import { RiskCalculatorPage } from '../pages/Trader/RiskCalculatorPage';
import { PortfolioJournalPage } from '../pages/Trader/PortfolioJournalPage';
import { AiTradingAssistantPage } from '../pages/Trader/AiTradingAssistantPage';

function WorkspaceRouter({ path, params }: { path: string; params: URLSearchParams }) {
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

export function AppRouter() {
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
      <WorkspaceRouter path={path} params={params} />
    </AppShell>
  );
}
