import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  INITIAL_ALERT_EVENTS,
  INITIAL_ALERT_RULES,
  INITIAL_AUDIT_LOGS,
  INITIAL_BUSINESS_PROFILE,
  INITIAL_COMPANIES,
  INITIAL_FORECASTS,
  INITIAL_GRAPH_EDGES,
  INITIAL_GRAPH_NODES,
  INITIAL_MATERIALS,
  INITIAL_PROJECTS,
  INITIAL_QUOTATION_LINES,
  INITIAL_REVIEW_QUEUE,
  INITIAL_RFQS,
  INITIAL_SUPPLIERS,
  INITIAL_TENDERS,
} from '../data/mockDatabase';
import type {
  AlertEvent,
  AlertRule,
  AuditLogEntry,
  BusinessProfile,
  ForecastScenario,
  GovProject,
  GraphEdge,
  GraphNode,
  ListedCompany,
  MaterialSeries,
  PipelineStage,
  QuotationLine,
  ReviewQueueItem,
  RfqRecord,
  SupplierProfile,
  TenderRecord,
  WorkspaceRole,
} from '../types';

const STORAGE_KEY = 'nexus_ai_workspace_state_v1';

interface PersistedSlice {
  role: WorkspaceRole;
  savedProjectIds: string[];
  savedTenderIds: string[];
  savedCompanyIds: string[];
  savedMaterialIds: string[];
  dismissedTenderIds: string[];
  tenderPipeline: Record<string, PipelineStage>;
  businessProfile: BusinessProfile;
  rfqs: RfqRecord[];
  quotationLines: QuotationLine[];
  alertRules: AlertRule[];
  alertEvents: AlertEvent[];
  reviewQueue: ReviewQueueItem[];
  auditLogs: AuditLogEntry[];
  graphEdges: GraphEdge[];
  suppliers: SupplierProfile[];
}

function loadPersisted(): Partial<PersistedSlice> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedSlice>;
  } catch {
    return {};
  }
}

interface NexusContextValue {
  role: WorkspaceRole;
  setRole: (role: WorkspaceRole) => void;
  route: string;
  navigate: (path: string) => void;

  projects: GovProject[];
  tenders: TenderRecord[];
  companies: ListedCompany[];
  suppliers: SupplierProfile[];
  materials: MaterialSeries[];
  forecasts: ForecastScenario[];
  graphNodes: GraphNode[];
  graphEdges: GraphEdge[];

  savedProjectIds: string[];
  savedTenderIds: string[];
  savedCompanyIds: string[];
  savedMaterialIds: string[];
  dismissedTenderIds: string[];
  toggleSaveProject: (id: string) => void;
  toggleSaveTender: (id: string) => void;
  toggleSaveCompany: (id: string) => void;
  toggleSaveMaterial: (id: string) => void;
  dismissTender: (id: string) => void;
  restoreDismissedTender: (id: string) => void;

  tenderPipeline: Record<string, PipelineStage>;
  setTenderPipelineStage: (tenderId: string, stage: PipelineStage) => void;

  businessProfile: BusinessProfile;
  updateBusinessProfile: (next: BusinessProfile) => void;

  rfqs: RfqRecord[];
  createRfq: (rfq: Omit<RfqRecord, 'id' | 'createdAt' | 'status'>) => void;
  submitRfqQuote: (id: string, unitRateInr: number, leadTimeDays: number, note: string) => void;
  updateRfqStatus: (id: string, status: RfqRecord['status']) => void;

  quotationLines: QuotationLine[];
  setQuotationLines: React.Dispatch<React.SetStateAction<QuotationLine[]>>;

  alertRules: AlertRule[];
  addAlertRule: (rule: Omit<AlertRule, 'id' | 'createdAt'>) => void;
  toggleAlertRule: (id: string) => void;
  deleteAlertRule: (id: string) => void;

  alertEvents: AlertEvent[];
  markAlertRead: (id: string) => void;
  markAllAlertsRead: () => void;

  reviewQueue: ReviewQueueItem[];
  decideReviewItem: (id: string, decision: 'approved' | 'rejected' | 'needs_review') => void;

  auditLogs: AuditLogEntry[];
  logAction: (action: string, entity: string, entityId: string, metadata: string) => void;

  toast: string | null;
  notify: (msg: string) => void;
}

const NexusContext = createContext<NexusContextValue | null>(null);

function nowIstString() {
  return new Date().toLocaleString('en-IN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }) + ' IST';
}

export function NexusProvider({ children }: { children: React.ReactNode }) {
  const initial = loadPersisted();

  const [role, setRoleState] = useState<WorkspaceRole>(initial.role ?? 'investor');
  const [route, setRoute] = useState<string>(() => {
    const hash = window.location.hash.replace(/^#/, '');
    return hash.startsWith('/') ? hash : '/';
  });

  const [savedProjectIds, setSavedProjectIds] = useState<string[]>(initial.savedProjectIds ?? ['prj-nh48-exp', 'prj-dfcc-wr']);
  const [savedTenderIds, setSavedTenderIds] = useState<string[]>(initial.savedTenderIds ?? ['tnd-mh-01', 'tnd-gj-01']);
  const [savedCompanyIds, setSavedCompanyIds] = useState<string[]>(initial.savedCompanyIds ?? ['cmp-lt', 'cmp-polycab', 'cmp-keci']);
  const [savedMaterialIds, setSavedMaterialIds] = useState<string[]>(initial.savedMaterialIds ?? ['mat-tmt', 'mat-copper']);
  const [dismissedTenderIds, setDismissedTenderIds] = useState<string[]>(initial.dismissedTenderIds ?? []);
  const [tenderPipeline, setTenderPipeline] = useState<Record<string, PipelineStage>>(
    initial.tenderPipeline ?? {
      'tnd-mh-01': 'preparing',
      'tnd-gj-01': 'reviewing',
    }
  );
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>(initial.businessProfile ?? INITIAL_BUSINESS_PROFILE);
  const [rfqs, setRfqs] = useState<RfqRecord[]>(initial.rfqs ?? INITIAL_RFQS);
  const [quotationLines, setQuotationLines] = useState<QuotationLine[]>(initial.quotationLines ?? INITIAL_QUOTATION_LINES);
  const [alertRules, setAlertRules] = useState<AlertRule[]>(initial.alertRules ?? INITIAL_ALERT_RULES);
  const [alertEvents, setAlertEvents] = useState<AlertEvent[]>(initial.alertEvents ?? INITIAL_ALERT_EVENTS);
  const [reviewQueue, setReviewQueue] = useState<ReviewQueueItem[]>(initial.reviewQueue ?? INITIAL_REVIEW_QUEUE);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(initial.auditLogs ?? INITIAL_AUDIT_LOGS);
  const [graphEdges, setGraphEdges] = useState<GraphEdge[]>(initial.graphEdges ?? INITIAL_GRAPH_EDGES);
  const [suppliers, setSuppliers] = useState<SupplierProfile[]>(initial.suppliers ?? INITIAL_SUPPLIERS);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Persist user slice
  useEffect(() => {
    try {
      const payload: PersistedSlice = {
        role,
        savedProjectIds,
        savedTenderIds,
        savedCompanyIds,
        savedMaterialIds,
        dismissedTenderIds,
        tenderPipeline,
        businessProfile,
        rfqs,
        quotationLines,
        alertRules,
        alertEvents,
        reviewQueue,
        auditLogs,
        graphEdges,
        suppliers,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    role,
    savedProjectIds,
    savedTenderIds,
    savedCompanyIds,
    savedMaterialIds,
    dismissedTenderIds,
    tenderPipeline,
    businessProfile,
    rfqs,
    quotationLines,
    alertRules,
    alertEvents,
    reviewQueue,
    auditLogs,
    graphEdges,
    suppliers,
  ]);

  // Sync browser hash navigation
  useEffect(() => {
    const onHashChange = () => {
      const next = window.location.hash.replace(/^#/, '');
      if (next.startsWith('/')) {
        setRoute(next);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((path: string) => {
    const clean = path.startsWith('/') ? path : `/${path}`;
    window.location.hash = clean;
    setRoute(clean);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const logAction = useCallback(
    (action: string, entity: string, entityId: string, metadata: string) => {
      const entry: AuditLogEntry = {
        id: `aud-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        actor: 'Workspace User',
        role,
        action,
        entity,
        entityId,
        timestamp: nowIstString(),
        metadata,
      };
      setAuditLogs((prev) => [entry, ...prev].slice(0, 80));
    },
    [role]
  );

  const setRole = useCallback(
    (next: WorkspaceRole) => {
      setRoleState(next);
      notify(`Switched workspace to ${next.charAt(0).toUpperCase() + next.slice(1)}`);
    },
    [notify]
  );

  const toggleSaveProject = useCallback(
    (id: string) => {
      setSavedProjectIds((prev) => {
        const exists = prev.includes(id);
        notify(exists ? 'Removed project from watchlist' : 'Saved project to watchlist');
        logAction(exists ? 'PROJECT_UNSAVED' : 'PROJECT_SAVED', 'project', id, exists ? 'Removed from watchlist' : 'Added to watchlist');
        return exists ? prev.filter((x) => x !== id) : [...prev, id];
      });
    },
    [notify, logAction]
  );

  const toggleSaveTender = useCallback(
    (id: string) => {
      setSavedTenderIds((prev) => {
        const exists = prev.includes(id);
        notify(exists ? 'Removed tender from watchlist' : 'Saved tender to pipeline');
        logAction(exists ? 'TENDER_UNSAVED' : 'TENDER_SAVED', 'tender', id, exists ? 'Removed from saved list' : 'Added to saved tender pipeline');
        if (!exists) {
          setTenderPipeline((p) => (p[id] ? p : { ...p, [id]: 'discovered' }));
        }
        return exists ? prev.filter((x) => x !== id) : [...prev, id];
      });
    },
    [notify, logAction]
  );

  const toggleSaveCompany = useCallback(
    (id: string) => {
      setSavedCompanyIds((prev) => {
        const exists = prev.includes(id);
        notify(exists ? 'Removed company from watchlist' : 'Added company to exposure watchlist');
        logAction(exists ? 'COMPANY_UNSAVED' : 'COMPANY_SAVED', 'company', id, exists ? 'Removed from watchlist' : 'Added to watchlist');
        return exists ? prev.filter((x) => x !== id) : [...prev, id];
      });
    },
    [notify, logAction]
  );

  const toggleSaveMaterial = useCallback(
    (id: string) => {
      setSavedMaterialIds((prev) => {
        const exists = prev.includes(id);
        notify(exists ? 'Removed material from tracking' : 'Added material to tracking');
        return exists ? prev.filter((x) => x !== id) : [...prev, id];
      });
    },
    [notify]
  );

  const dismissTender = useCallback(
    (id: string) => {
      setDismissedTenderIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      notify('Opportunity dismissed');
    },
    [notify]
  );

  const restoreDismissedTender = useCallback((id: string) => {
    setDismissedTenderIds((prev) => prev.filter((x) => x !== id));
  }, []);

  const setTenderPipelineStage = useCallback(
    (tenderId: string, stage: PipelineStage) => {
      setTenderPipeline((prev) => ({ ...prev, [tenderId]: stage }));
      setSavedTenderIds((prev) => (prev.includes(tenderId) ? prev : [...prev, tenderId]));
      notify(`Pipeline updated to ${stage.replace(/_/g, ' ')}`);
      logAction('PIPELINE_UPDATED', 'tender', tenderId, `Moved tender to stage: ${stage}`);
    },
    [notify, logAction]
  );

  const updateBusinessProfile = useCallback(
    (next: BusinessProfile) => {
      setBusinessProfile(next);
      notify('Business profile saved');
      logAction('BUSINESS_PROFILE_UPDATED', 'business_profile', next.legalName, `Updated turnover ₹${next.turnoverCr} Cr, ${next.yearsExperience} yrs experience`);
    },
    [notify, logAction]
  );

  const createRfq = useCallback(
    (rfq: Omit<RfqRecord, 'id' | 'createdAt' | 'status'>) => {
      const id = `RFQ-2026-${Math.floor(200 + Math.random() * 799)}`;
      const record: RfqRecord = {
        ...rfq,
        id,
        status: 'sent',
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setRfqs((prev) => [record, ...prev]);
      setAlertEvents((prev) => [
        {
          id: `ale-${Date.now()}`,
          title: `RFQ sent — ${id}`,
          detail: `${rfq.item} (${rfq.quantity} ${rfq.unit}) sent to ${rfq.supplierName}.`,
          type: 'supplier_rfq',
          timestamp: nowIstString(),
          read: false,
          linkRoute: '/rfq/inbox',
        },
        ...prev,
      ]);
      logAction('RFQ_CREATED', 'rfq', id, `Sent enquiry to ${rfq.supplierName} for ${rfq.item}`);
      notify(`RFQ ${id} sent to ${rfq.supplierName}`);
    },
    [logAction, notify]
  );

  const submitRfqQuote = useCallback(
    (id: string, unitRateInr: number, leadTimeDays: number, note: string) => {
      setRfqs((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                status: 'quoted',
                quotedUnitRateInr: unitRateInr,
                quotedLeadTimeDays: leadTimeDays,
                quotedNote: note,
              }
            : r
        )
      );
      logAction('RFQ_QUOTED', 'rfq', id, `Submitted quotation ₹${unitRateInr.toLocaleString('en-IN')}/unit, lead ${leadTimeDays}d`);
      notify(`Quotation submitted for ${id}`);
    },
    [logAction, notify]
  );

  const updateRfqStatus = useCallback(
    (id: string, status: RfqRecord['status']) => {
      setRfqs((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      logAction('RFQ_STATUS_CHANGED', 'rfq', id, `Updated status to ${status}`);
      notify(`RFQ ${id} marked ${status}`);
    },
    [logAction, notify]
  );

  const addAlertRule = useCallback(
    (rule: Omit<AlertRule, 'id' | 'createdAt'>) => {
      const id = `alr-${Date.now()}`;
      setAlertRules((prev) => [
        { ...rule, id, createdAt: new Date().toISOString().slice(0, 10) },
        ...prev,
      ]);
      logAction('ALERT_RULE_CREATED', 'alert', id, `${rule.title} (${rule.channel})`);
      notify('Alert rule created');
    },
    [logAction, notify]
  );

  const toggleAlertRule = useCallback((id: string) => {
    setAlertRules((prev) => prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)));
  }, []);

  const deleteAlertRule = useCallback((id: string) => {
    setAlertRules((prev) => prev.filter((a) => a.id !== id));
    notify('Alert rule removed');
  }, [notify]);

  const markAlertRead = useCallback((id: string) => {
    setAlertEvents((prev) => prev.map((e) => (e.id === id ? { ...e, read: true } : e)));
  }, []);

  const markAllAlertsRead = useCallback(() => {
    setAlertEvents((prev) => prev.map((e) => ({ ...e, read: true })));
    notify('All notifications marked as read');
  }, [notify]);

  const decideReviewItem = useCallback(
    (id: string, decision: 'approved' | 'rejected' | 'needs_review') => {
      setReviewQueue((prev) => prev.map((item) => (item.id === id ? { ...item, status: decision } : item)));
      // Sync related graph edge or supplier verification state to demonstrate live data linkage
      if (id === 'rev-1') {
        const edgeStatus = decision === 'approved' ? 'confirmed' : decision === 'rejected' ? 'rejected' : 'candidate';
        setGraphEdges((prev) => prev.map((e) => (e.id === 'e-4' ? { ...e, status: edgeStatus } : e)));
      }
      if (id === 'rev-3') {
        const verStatus = decision === 'approved' ? 'verified' : decision === 'rejected' ? 'unverified' : 'pending_review';
        setSuppliers((prev) => prev.map((s) => (s.id === 'sup-aravalli-conductors' ? { ...s, verificationStatus: verStatus } : s)));
      }
      logAction('REVIEW_DECISION', 'review_queue', id, `Marked item as ${decision}`);
      notify(`Review item marked ${decision.replace(/_/g, ' ')}`);
    },
    [logAction, notify]
  );

  return (
    <NexusContext.Provider
      value={{
        role,
        setRole,
        route,
        navigate,
        projects: INITIAL_PROJECTS,
        tenders: INITIAL_TENDERS,
        companies: INITIAL_COMPANIES,
        suppliers,
        materials: INITIAL_MATERIALS,
        forecasts: INITIAL_FORECASTS,
        graphNodes: INITIAL_GRAPH_NODES,
        graphEdges,
        savedProjectIds,
        savedTenderIds,
        savedCompanyIds,
        savedMaterialIds,
        dismissedTenderIds,
        toggleSaveProject,
        toggleSaveTender,
        toggleSaveCompany,
        toggleSaveMaterial,
        dismissTender,
        restoreDismissedTender,
        tenderPipeline,
        setTenderPipelineStage,
        businessProfile,
        updateBusinessProfile,
        rfqs,
        createRfq,
        submitRfqQuote,
        updateRfqStatus,
        quotationLines,
        setQuotationLines,
        alertRules,
        addAlertRule,
        toggleAlertRule,
        deleteAlertRule,
        alertEvents,
        markAlertRead,
        markAllAlertsRead,
        reviewQueue,
        decideReviewItem,
        auditLogs,
        logAction,
        toast,
        notify,
      }}
    >
      {children}
    </NexusContext.Provider>
  );
}

export function useNexus() {
  const ctx = useContext(NexusContext);
  if (!ctx) {
    throw new Error('useNexus must be used within NexusProvider');
  }
  return ctx;
}
