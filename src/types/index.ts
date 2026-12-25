export type WorkspaceRole = 'investor' | 'analyst' | 'business' | 'supplier' | 'admin';

export type ProjectStage =
  | 'proposed'
  | 'announced'
  | 'approved'
  | 'ongoing'
  | 'delayed'
  | 'suspended'
  | 'completed'
  | 'cancelled';

export type TenderStatus =
  | 'draft'
  | 'published'
  | 'corrigendum'
  | 'open'
  | 'closed'
  | 'evaluation'
  | 'awarded'
  | 'cancelled';

export type RelationshipStatus = 'confirmed' | 'inferred' | 'candidate' | 'rejected' | 'needs_review';

export type PipelineStage =
  | 'discovered'
  | 'reviewing'
  | 'preparing'
  | 'submitted_externally'
  | 'outcome';

export interface EvidenceRef {
  id: string;
  sourceName: string;
  sourceUrl: string;
  documentTitle: string;
  pageNo: number | null;
  publishedAt: string;
  checkedAt: string;
  extractionMethod: 'official_filing' | 'pdf_extraction' | 'manual_review' | 'entity_matcher';
  confidence: number; // 0..1
  excerpt: string;
}

export interface ProjectMilestone {
  date: string;
  label: string;
  stage: ProjectStage;
  note: string;
  sourceUrl: string;
}

export interface CostHistoryPoint {
  date: string;
  estimatedCr: number;
  revisedCr: number;
  note: string;
}

export interface GovProject {
  id: string;
  externalId: string;
  name: string;
  sector: 'Highways & Roads' | 'Railways & Metro' | 'Power & Grid' | 'Renewable Energy' | 'Ports & Maritime' | 'Water & Urban Infra';
  state: string;
  district: string;
  authority: string;
  stage: ProjectStage;
  approvedCostCr: number;
  revisedCostCr: number;
  physicalProgressPct: number;
  expectedCompletion: string;
  announcedAt: string;
  lastCheckedAt: string;
  sourceName: string;
  sourceUrl: string;
  summary: string;
  milestones: ProjectMilestone[];
  costHistory: CostHistoryPoint[];
  linkedTenderIds: string[];
  linkedCompanyIds: string[];
  requiredMaterials: string[];
  evidenceNote: string;
  isDemoData: true;
}

export interface TenderItem {
  id: string;
  boqCode: string;
  description: string;
  materialCategory: string;
  quantity: number | null;
  unit: string;
  estimatedRateInr: number | null;
  pageNo: number;
}

export interface TenderClause {
  id: string;
  clauseNo: string;
  type: 'eligibility' | 'financial' | 'technical' | 'registration' | 'emd' | 'submission';
  title: string;
  clauseText: string;
  pageNo: number;
  requiredMinTurnoverCr?: number;
  requiredYearsExperience?: number;
  requiredCategory?: string;
  requiredCertification?: string;
  requiredState?: string;
  requiresGstCin?: boolean;
}

export interface Corrigendum {
  id: string;
  date: string;
  title: string;
  changeSummary: string;
  sourceUrl: string;
}

export interface TenderRecord {
  id: string;
  externalId: string;
  projectId: string;
  title: string;
  authority: string;
  portalName: string;
  officialUrl: string;
  state: string;
  category: string;
  status: TenderStatus;
  publishedAt: string;
  closingAt: string;
  bidOpeningAt: string;
  estimatedValueCr: number;
  emdLakhs: number;
  tenderFeeInr: number;
  summary: string;
  lastCheckedAt: string;
  sourceDocumentTitle: string;
  items: TenderItem[];
  clauses: TenderClause[];
  corrigenda: Corrigendum[];
  awardedVendorName?: string;
  awardedValueCr?: number;
  awardedAt?: string;
  isDemoData: true;
}

export interface CompanyFinancial {
  period: string;
  revenueCr: number;
  ebitdaCr: number;
  netDebtCr: number;
  operatingCashFlowCr: number;
  ebitdaMarginPct: number;
}

export interface PricePoint {
  date: string;
  close: number;
  volumeK: number;
}

export interface CompanyProjectExposure {
  projectId: string;
  tenderId?: string;
  relation: 'contract_awarded_to' | 'bid_on_tender' | 'supplies_material_to' | 'subsidiary_of';
  status: RelationshipStatus;
  statedValueCr: number | null;
  confidence: number;
  evidence: EvidenceRef;
}

export interface ListedCompany {
  id: string;
  name: string;
  nseSymbol: string;
  bseCode: string;
  cin: string;
  sector: string;
  marketCapCr: number;
  currentPriceInr: number;
  priceChangePct: number;
  priceFeedType: 'Delayed / Sample EOD';
  priceAsOf: string;
  orderBookCr: number | null;
  orderBookAsOf: string;
  summary: string;
  keyRisks: string[];
  financials: CompanyFinancial[];
  priceHistory: PricePoint[];
  exposures: CompanyProjectExposure[];
  isDemoData: true;
}

export interface SupplierProfile {
  id: string;
  legalName: string;
  categories: string[];
  materials: string[];
  state: string;
  city: string;
  serviceAreas: string[];
  capacityBand: string;
  verificationStatus: 'verified' | 'pending_review' | 'unverified';
  certifications: string[];
  establishedYear: number;
  catalogue: { item: string; spec: string; unit: string; indicativeRateInr: number | null }[];
  contactMasked: string;
  evidenceSource: string;
  lastUpdated: string;
  isDemoData: true;
}

export interface MaterialSeries {
  id: string;
  name: string;
  category: string;
  unit: string;
  marketLocation: string;
  priceBasis: string;
  sourceName: string;
  currentPriceInr: number;
  change30dPct: number;
  asOf: string;
  statedBoqDemand: number;
  estimatedUnit: string;
  confirmedPurchased: number | null;
  demandClusters: string[];
  alternativesNote: string;
  history: { date: string; price: number }[];
  linkedSupplierIds: string[];
  linkedProjectIds: string[];
  isDemoData: true;
}

export interface GraphNode {
  id: string;
  label: string;
  sublabel: string;
  type: 'project' | 'tender' | 'company' | 'vendor' | 'material';
  x: number;
  y: number;
  meta: Record<string, string>;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  label: 'has_tender' | 'contract_awarded_to' | 'supplies_material_to' | 'subsidiary_of' | 'project_requires' | 'bid_on_tender';
  status: RelationshipStatus;
  confidence: number;
  evidence: EvidenceRef;
}

export interface ForecastScenario {
  id: string;
  targetId: string;
  targetName: string;
  targetType: 'company' | 'commodity';
  symbolOrUnit: string;
  horizonMonths: 3 | 6 | 12;
  asOf: string;
  modelVersion: string;
  trainingCutoff: string;
  baseValue: number;
  bullRange: [number, number];
  baseRange: [number, number];
  bearRange: [number, number];
  backtestMetrics: {
    maePct: number;
    rmsePct: number;
    directionalHitRatePct: number;
    samplePeriods: string;
    baselineComparison: string;
  };
  drivers: { name: string; direction: 'positive' | 'negative' | 'neutral'; note: string }[];
  risks: string[];
  series: { period: string; actual: number | null; base: number | null; bull: number | null; bear: number | null }[];
}

export interface NationalSource {
  id: string;
  name: string;
  url: string;
  useInNexus: string;
  integrationNote: string;
  accessMethod: 'Public Portal' | 'Dataset API' | 'PDF / Reports' | 'Licensed Feed';
  licenceStatus: 'Verify terms' | 'Public open data' | 'Commercial licence required';
  connectorStatus: 'Configured (sample)' | 'Discovery' | 'Planned';
  lastChecked: string;
}

export interface StateSource {
  id: string;
  jurisdiction: string;
  type: 'State' | 'Union Territory';
  eprocUrl: string;
  financeNote: string;
  accessMethod: 'NIC GePNIC' | 'Custom Portal' | 'Discovery';
  status: 'Active sample' | 'Discovery' | 'Pending verification';
  lastChecked: string;
}

export interface ReviewQueueItem {
  id: string;
  type: 'entity_match' | 'extraction_correction' | 'supplier_verification';
  title: string;
  proposedLink: string;
  confidence: number;
  status: 'needs_review' | 'approved' | 'rejected';
  submittedAt: string;
  rationale: string;
  evidence: EvidenceRef;
}

export interface BusinessProfile {
  legalName: string;
  businessType: string;
  state: string;
  serviceCategories: string[];
  materialsOffered: string[];
  turnoverCr: number;
  yearsExperience: number;
  certifications: string[];
  gstRegistered: boolean;
  cinOrMsme: string;
}

export interface RfqRecord {
  id: string;
  supplierId: string;
  supplierName: string;
  buyerName: string;
  item: string;
  specification: string;
  quantity: number;
  unit: string;
  deliveryLocation: string;
  expectedDate: string;
  status: 'draft' | 'sent' | 'viewed' | 'quoted' | 'closed';
  createdAt: string;
  quotedUnitRateInr?: number;
  quotedLeadTimeDays?: number;
  quotedNote?: string;
}

export interface QuotationLine {
  id: string;
  description: string;
  unit: string;
  quantity: number;
  unitRateInr: number;
  gstPct: number;
}

export interface AlertRule {
  id: string;
  title: string;
  type: 'new_tender' | 'corrigendum' | 'closing_soon' | 'award_announced' | 'project_update' | 'company_disclosure' | 'commodity_threshold' | 'supplier_rfq';
  target: string;
  channel: 'In-app' | 'In-app + Email digest';
  quietHours: string;
  enabled: boolean;
  createdAt: string;
}

export interface AlertEvent {
  id: string;
  title: string;
  detail: string;
  type: AlertRule['type'];
  timestamp: string;
  read: boolean;
  linkRoute?: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  role: WorkspaceRole;
  action: string;
  entity: string;
  entityId: string;
  timestamp: string;
  metadata: string;
}
