import type { CandleBar } from '../utils/technicals';

export type VerificationStatus = 'Verified' | 'Delayed' | 'Estimated' | 'Unverified';
export type DataFeedType = 'Real-time' | 'Delayed' | 'EOD' | 'Calculated' | 'Provisional';

export interface VerifiedField<T> {
  value: T;
  source: string;
  dataType: DataFeedType;
  lastUpdated: string;
  verification: VerificationStatus;
  reportingPeriod: string;
  sourceUrl: string;
}

export type Timeframe = '1m' | '5m' | '15m' | '1H' | '1D' | '1W';

export interface TraderInstrument {
  symbol: string;
  name: string;
  kind: 'index' | 'equity';
  sector: string;
  exchange: 'NSE' | 'BSE';
  ltp: number;
  open: number;
  high: number;
  low: number;
  prevClose: number;
  changeAbs: number;
  changePct: number;
  volume: number;
  tradedValueCr: number;
  bid: number;
  ask: number;
  high52W: number;
  low52W: number;
  lowerCircuit: number;
  upperCircuit: number;
  tradingStatus: 'Normal Market Closed (Sample EOD)' | 'Index Reference (Sample EOD)';
  feedType: DataFeedType;
  verification: VerificationStatus;
  lastUpdated: string;
  sourceName: string;
  sourceUrl: string;
  // Extended Fundamental Ratios (equities only)
  peRatio: number | null;
  pbRatio: number | null;
  roePct: number | null;
  rocePct: number | null;
  debtToEquity: number | null;
  epsInr: number | null;
  revenueGrowthPct: number | null;
  profitGrowthPct: number | null;
  operatingMarginPct: number | null;
  promoterHoldingPct: number | null;
  reportingPeriod: string;
  fundamentalSource: string;
  // Scanner / Intelligence metadata
  volumeRatioVsAvg: number;
  fiiBias: 'Accumulating' | 'Neutral' | 'Distributing';
  sentimentSummary: string;
  sentimentScore: number; // 0-100
  volatilityAnnualPct: number;
  companyId?: string;
  quarterlyFinancials: Array<{
    period: string;
    revenueCr: number;
    netProfitCr: number;
    ebitdaCr: number;
    opMarginPct: number;
    eps: number;
  }>;
  yearlyFinancials: Array<{
    period: string;
    revenueCr: number;
    netProfitCr: number;
    ebitdaCr: number;
    opMarginPct: number;
    eps: number;
    ocfCr: number;
  }>;
}

export interface FiiDiiRow {
  date: string;
  label: string;
  fiiBuyCr: number;
  fiiSellCr: number;
  fiiNetCr: number;
  diiBuyCr: number;
  diiSellCr: number;
  diiNetCr: number;
  derivativesFiiNetCr: number;
  status: 'Provisional' | 'Final';
  source: string;
  sourceUrl: string;
}

export interface OptionStrikeRow {
  strike: number;
  callOi: number;
  callChgOi: number;
  callVol: number;
  callIv: number;
  callLtp: number;
  callDelta: number;
  callTheta: number;
  callGamma: number;
  callVega: number;
  callBuildup: 'Long Buildup' | 'Short Buildup' | 'Short Covering' | 'Long Unwinding';
  putOi: number;
  putChgOi: number;
  putVol: number;
  putIv: number;
  putLtp: number;
  putDelta: number;
  putTheta: number;
  putGamma: number;
  putVega: number;
  putBuildup: 'Long Buildup' | 'Short Buildup' | 'Short Covering' | 'Long Unwinding';
}

export interface FnoSnapshot {
  symbol: string;
  spot: number;
  futuresPrice: number;
  expiry: string;
  availableExpiries: string[];
  lotSize: number;
  atmIv: number;
  pcr: number;
  maxPain: number;
  lastUpdated: string;
  source: string;
  sourceUrl: string;
  verification: VerificationStatus;
  chain: OptionStrikeRow[];
}

export interface MarketAnnouncement {
  id: string;
  symbol: string;
  companyName: string;
  category:
    | 'Quarterly Results'
    | 'Dividend'
    | 'Bonus / Split'
    | 'M&A'
    | 'Bulk / Block Deal'
    | 'Regulatory Notice'
    | 'Contract / Order Win'
    | 'Economic Calendar';
  headline: string;
  summary: string;
  timestamp: string;
  verification: VerificationStatus;
  source: string;
  sourceUrl: string;
}

export interface HoldingRecord {
  id: string;
  symbol: string;
  qty: number;
  avgPrice: number;
  sector: string;
  addedAt: string;
}

export interface TradeJournalEntry {
  id: string;
  date: string;
  symbol: string;
  direction: 'Long' | 'Short';
  entryPrice: number;
  exitPrice: number;
  qty: number;
  charges: number;
  strategy: string;
  mistakes: string;
  notes: string;
}

export const TRADER_INSTRUMENTS: TraderInstrument[] = [
  {
    symbol: 'NIFTY 50',
    name: 'NIFTY 50 Index',
    kind: 'index',
    sector: 'Broad Market',
    exchange: 'NSE',
    ltp: 24852.4,
    open: 24720.1,
    high: 24912.6,
    low: 24688.25,
    prevClose: 24691.85,
    changeAbs: 160.55,
    changePct: 0.65,
    volume: 342800000,
    tradedValueCr: 31420,
    bid: 24852.0,
    ask: 24852.8,
    high52W: 26277.35,
    low52W: 21281.45,
    lowerCircuit: 22222.65,
    upperCircuit: 27161.05,
    tradingStatus: 'Index Reference (Sample EOD)',
    feedType: 'EOD',
    verification: 'Delayed',
    lastUpdated: '23 Dec 2026, 15:30 IST',
    sourceName: 'NSE Index Reference (Sample)',
    sourceUrl: 'https://www.nseindia.com/',
    peRatio: 22.8,
    pbRatio: 3.65,
    roePct: null,
    rocePct: null,
    debtToEquity: null,
    epsInr: null,
    revenueGrowthPct: null,
    profitGrowthPct: null,
    operatingMarginPct: null,
    promoterHoldingPct: null,
    reportingPeriod: 'Dec 2026 (Sample)',
    fundamentalSource: 'NSE Indices Reference',
    volumeRatioVsAvg: 1.18,
    fiiBias: 'Neutral',
    sentimentSummary: 'Large-cap index holding above 20-EMA with balanced breadth across banking and infrastructure heavyweights.',
    sentimentScore: 62,
    volatilityAnnualPct: 14.2,
    quarterlyFinancials: [],
    yearlyFinancials: [],
  },
  {
    symbol: 'BANKNIFTY',
    name: 'NIFTY Bank Index',
    kind: 'index',
    sector: 'Banking & Financials',
    exchange: 'NSE',
    ltp: 53418.75,
    open: 53120.0,
    high: 53640.2,
    low: 52995.4,
    prevClose: 53096.2,
    changeAbs: 322.55,
    changePct: 0.61,
    volume: 198400000,
    tradedValueCr: 18940,
    bid: 53418.0,
    ask: 53419.5,
    high52W: 54467.35,
    low52W: 44429.0,
    lowerCircuit: 47786.6,
    upperCircuit: 58405.8,
    tradingStatus: 'Index Reference (Sample EOD)',
    feedType: 'EOD',
    verification: 'Delayed',
    lastUpdated: '23 Dec 2026, 15:30 IST',
    sourceName: 'NSE Index Reference (Sample)',
    sourceUrl: 'https://www.nseindia.com/',
    peRatio: 15.1,
    pbRatio: 2.38,
    roePct: null,
    rocePct: null,
    debtToEquity: null,
    epsInr: null,
    revenueGrowthPct: null,
    profitGrowthPct: null,
    operatingMarginPct: null,
    promoterHoldingPct: null,
    reportingPeriod: 'Dec 2026 (Sample)',
    fundamentalSource: 'NSE Indices Reference',
    volumeRatioVsAvg: 1.24,
    fiiBias: 'Accumulating',
    sentimentSummary: 'Private banking weights saw steady short-covering near 53,000 support zone ahead of monthly expiry.',
    sentimentScore: 66,
    volatilityAnnualPct: 16.5,
    quarterlyFinancials: [],
    yearlyFinancials: [],
  },
  {
    symbol: 'RELIANCE',
    name: 'Reliance Industries Ltd',
    kind: 'equity',
    sector: 'Energy, Retail & Telecom',
    exchange: 'NSE',
    ltp: 1294.6,
    open: 1278.4,
    high: 1301.8,
    low: 1274.2,
    prevClose: 1279.15,
    changeAbs: 15.45,
    changePct: 1.21,
    volume: 14820450,
    tradedValueCr: 1918.6,
    bid: 1294.5,
    ask: 1294.75,
    high52W: 1608.8,
    low52W: 1217.0,
    lowerCircuit: 1151.25,
    upperCircuit: 1407.05,
    tradingStatus: 'Normal Market Closed (Sample EOD)',
    feedType: 'EOD',
    verification: 'Delayed',
    lastUpdated: '23 Dec 2026, 15:30 IST',
    sourceName: 'NSE EOD Sample (Verify via Exchange)',
    sourceUrl: 'https://www.nseindia.com/',
    peRatio: 24.4,
    pbRatio: 2.12,
    roePct: 9.8,
    rocePct: 10.6,
    debtToEquity: 0.42,
    epsInr: 53.05,
    revenueGrowthPct: 8.9,
    profitGrowthPct: 11.4,
    operatingMarginPct: 17.6,
    promoterHoldingPct: 50.1,
    reportingPeriod: 'Q2 FY27 (Sample)',
    fundamentalSource: 'BSE Filing Reference (Sample)',
    volumeRatioVsAvg: 1.42,
    fiiBias: 'Accumulating',
    sentimentSummary: 'Telecom ARPU resilience and new-energy commissioning updates support constructive medium-term sentiment; refining spreads remain cyclical.',
    sentimentScore: 68,
    volatilityAnnualPct: 19.4,
    quarterlyFinancials: [
      { period: 'Q3 FY26', revenueCr: 239800, netProfitCr: 18420, ebitdaCr: 42150, opMarginPct: 17.6, eps: 13.6 },
      { period: 'Q4 FY26', revenueCr: 248200, netProfitCr: 19110, ebitdaCr: 43800, opMarginPct: 17.6, eps: 14.1 },
      { period: 'Q1 FY27', revenueCr: 244100, netProfitCr: 17980, ebitdaCr: 41900, opMarginPct: 17.2, eps: 13.3 },
      { period: 'Q2 FY27', revenueCr: 256400, netProfitCr: 20150, ebitdaCr: 45120, opMarginPct: 17.6, eps: 14.9 },
    ],
    yearlyFinancials: [
      { period: 'FY23', revenueCr: 877835, netProfitCr: 66702, ebitdaCr: 142162, opMarginPct: 16.2, eps: 49.3, ocfCr: 115032 },
      { period: 'FY24', revenueCr: 901064, netProfitCr: 69621, ebitdaCr: 162233, opMarginPct: 18.0, eps: 51.4, ocfCr: 158788 },
      { period: 'FY25', revenueCr: 964200, netProfitCr: 74200, ebitdaCr: 171600, opMarginPct: 17.8, eps: 54.8, ocfCr: 164200 },
      { period: 'FY26', revenueCr: 1028500, netProfitCr: 81400, ebitdaCr: 182400, opMarginPct: 17.7, eps: 60.1, ocfCr: 176500 },
    ],
  },
  {
    symbol: 'LT',
    name: 'Larsen & Toubro Ltd',
    kind: 'equity',
    sector: 'EPC & Infrastructure',
    exchange: 'NSE',
    ltp: 3542.6,
    open: 3495.0,
    high: 3568.4,
    low: 3482.1,
    prevClose: 3493.0,
    changeAbs: 49.6,
    changePct: 1.42,
    volume: 2390420,
    tradedValueCr: 846.8,
    bid: 3542.1,
    ask: 3543.0,
    high52W: 3948.6,
    low52W: 3175.05,
    lowerCircuit: 3143.7,
    upperCircuit: 3842.3,
    tradingStatus: 'Normal Market Closed (Sample EOD)',
    feedType: 'EOD',
    verification: 'Delayed',
    lastUpdated: '23 Dec 2026, 15:30 IST',
    sourceName: 'NSE EOD Sample (Verify via Exchange)',
    sourceUrl: 'https://www.nseindia.com/',
    peRatio: 32.1,
    pbRatio: 5.15,
    roePct: 16.4,
    rocePct: 14.8,
    debtToEquity: 1.08,
    epsInr: 110.35,
    revenueGrowthPct: 13.7,
    profitGrowthPct: 15.2,
    operatingMarginPct: 10.8,
    promoterHoldingPct: 0.0,
    reportingPeriod: 'Q2 FY27 (Sample)',
    fundamentalSource: 'BSE Filing Reference (Sample)',
    volumeRatioVsAvg: 1.56,
    fiiBias: 'Accumulating',
    sentimentSummary: 'Confirmed ₹1,588 Cr highway EPC award underpins order-book visibility; watch TMT steel input cost pressure on margins.',
    sentimentScore: 72,
    volatilityAnnualPct: 21.8,
    companyId: 'cmp-lt',
    quarterlyFinancials: [
      { period: 'Q3 FY26', revenueCr: 68400, netProfitCr: 3720, ebitdaCr: 7250, opMarginPct: 10.6, eps: 27.1 },
      { period: 'Q4 FY26', revenueCr: 79600, netProfitCr: 4510, ebitdaCr: 8915, opMarginPct: 11.2, eps: 32.8 },
      { period: 'Q1 FY27', revenueCr: 64100, netProfitCr: 3180, ebitdaCr: 6730, opMarginPct: 10.5, eps: 23.1 },
      { period: 'Q2 FY27', revenueCr: 71900, netProfitCr: 3890, ebitdaCr: 7765, opMarginPct: 10.8, eps: 28.3 },
    ],
    yearlyFinancials: [
      { period: 'FY23', revenueCr: 183340, netProfitCr: 10471, ebitdaCr: 20750, opMarginPct: 11.3, eps: 74.5, ocfCr: 22770 },
      { period: 'FY24', revenueCr: 221113, netProfitCr: 13059, ebitdaCr: 23490, opMarginPct: 10.6, eps: 94.9, ocfCr: 18260 },
      { period: 'FY25', revenueCr: 254600, netProfitCr: 15120, ebitdaCr: 26730, opMarginPct: 10.5, eps: 109.9, ocfCr: 24120 },
      { period: 'FY26', revenueCr: 289400, netProfitCr: 17410, ebitdaCr: 31250, opMarginPct: 10.8, eps: 126.5, ocfCr: 27900 },
    ],
  },
  {
    symbol: 'POLYCAB',
    name: 'Polycab India Ltd',
    kind: 'equity',
    sector: 'Cables & Electricals',
    exchange: 'NSE',
    ltp: 6540.0,
    open: 6415.0,
    high: 6582.5,
    low: 6398.0,
    prevClose: 6400.45,
    changeAbs: 139.55,
    changePct: 2.18,
    volume: 694200,
    tradedValueCr: 454.0,
    bid: 6538.5,
    ask: 6541.5,
    high52W: 7605.0,
    low52W: 4555.0,
    lowerCircuit: 5760.4,
    upperCircuit: 7040.5,
    tradingStatus: 'Normal Market Closed (Sample EOD)',
    feedType: 'EOD',
    verification: 'Delayed',
    lastUpdated: '23 Dec 2026, 15:30 IST',
    sourceName: 'NSE EOD Sample (Verify via Exchange)',
    sourceUrl: 'https://www.nseindia.com/',
    peRatio: 43.2,
    pbRatio: 8.8,
    roePct: 21.6,
    rocePct: 28.4,
    debtToEquity: 0.02,
    epsInr: 151.4,
    revenueGrowthPct: 16.1,
    profitGrowthPct: 18.6,
    operatingMarginPct: 13.8,
    promoterHoldingPct: 63.1,
    reportingPeriod: 'Q2 FY27 (Sample)',
    fundamentalSource: 'BSE Filing Reference (Sample)',
    volumeRatioVsAvg: 1.88,
    fiiBias: 'Accumulating',
    sentimentSummary: 'Strong volume breakout driven by T&D and railway cable tender demand; copper price inflation (+3.9% 30d) is key margin watch.',
    sentimentScore: 74,
    volatilityAnnualPct: 26.4,
    companyId: 'cmp-polycab',
    quarterlyFinancials: [
      { period: 'Q3 FY26', revenueCr: 6180, netProfitCr: 540, ebitdaCr: 840, opMarginPct: 13.6, eps: 35.9 },
      { period: 'Q4 FY26', revenueCr: 6820, netProfitCr: 615, ebitdaCr: 960, opMarginPct: 14.1, eps: 40.9 },
      { period: 'Q1 FY27', revenueCr: 5940, netProfitCr: 505, ebitdaCr: 805, opMarginPct: 13.5, eps: 33.6 },
      { period: 'Q2 FY27', revenueCr: 6690, netProfitCr: 595, ebitdaCr: 925, opMarginPct: 13.8, eps: 39.5 },
    ],
    yearlyFinancials: [
      { period: 'FY23', revenueCr: 14108, netProfitCr: 1282, ebitdaCr: 1852, opMarginPct: 13.1, eps: 85.4, ocfCr: 1428 },
      { period: 'FY24', revenueCr: 18039, netProfitCr: 1803, ebitdaCr: 2491, opMarginPct: 13.8, eps: 119.9, ocfCr: 1296 },
      { period: 'FY25', revenueCr: 21420, netProfitCr: 2110, ebitdaCr: 2892, opMarginPct: 13.5, eps: 140.4, ocfCr: 1940 },
      { period: 'FY26', revenueCr: 24860, netProfitCr: 2495, ebitdaCr: 3430, opMarginPct: 13.8, eps: 165.9, ocfCr: 2380 },
    ],
  },
  {
    symbol: 'KEC',
    name: 'KEC International Ltd',
    kind: 'equity',
    sector: 'Power T&D & Rail EPC',
    exchange: 'NSE',
    ltp: 904.2,
    open: 912.5,
    high: 918.0,
    low: 896.8,
    prevClose: 910.0,
    changeAbs: -5.8,
    changePct: -0.64,
    volume: 912400,
    tradedValueCr: 82.5,
    bid: 903.9,
    ask: 904.5,
    high52W: 1168.4,
    low52W: 668.25,
    lowerCircuit: 728.0,
    upperCircuit: 1092.0,
    tradingStatus: 'Normal Market Closed (Sample EOD)',
    feedType: 'EOD',
    verification: 'Delayed',
    lastUpdated: '23 Dec 2026, 15:30 IST',
    sourceName: 'NSE EOD Sample (Verify via Exchange)',
    sourceUrl: 'https://www.nseindia.com/',
    peRatio: 28.9,
    pbRatio: 4.9,
    roePct: 15.2,
    rocePct: 16.4,
    debtToEquity: 0.78,
    epsInr: 31.28,
    revenueGrowthPct: 14.6,
    profitGrowthPct: 28.4,
    operatingMarginPct: 7.5,
    promoterHoldingPct: 50.1,
    reportingPeriod: 'Q2 FY27 (Sample)',
    fundamentalSource: 'BSE Filing Reference (Sample)',
    volumeRatioVsAvg: 0.91,
    fiiBias: 'Neutral',
    sentimentSummary: 'Healthy margin recovery vs FY24; stock consolidating below ₹920 resistance ahead of 765 kV tender award outcome.',
    sentimentScore: 59,
    volatilityAnnualPct: 31.2,
    companyId: 'cmp-keci',
    quarterlyFinancials: [
      { period: 'Q3 FY26', revenueCr: 6250, netProfitCr: 185, ebitdaCr: 455, opMarginPct: 7.3, eps: 7.2 },
      { period: 'Q4 FY26', revenueCr: 7190, netProfitCr: 268, ebitdaCr: 575, opMarginPct: 8.0, eps: 10.4 },
      { period: 'Q1 FY27', revenueCr: 5620, netProfitCr: 142, ebitdaCr: 398, opMarginPct: 7.1, eps: 5.5 },
      { period: 'Q2 FY27', revenueCr: 6410, netProfitCr: 204, ebitdaCr: 482, opMarginPct: 7.5, eps: 7.9 },
    ],
    yearlyFinancials: [
      { period: 'FY23', revenueCr: 17282, netProfitCr: 176, ebitdaCr: 830, opMarginPct: 4.8, eps: 6.8, ocfCr: 520 },
      { period: 'FY24', revenueCr: 19914, netProfitCr: 347, ebitdaCr: 1215, opMarginPct: 6.1, eps: 13.5, ocfCr: 740 },
      { period: 'FY25', revenueCr: 22180, netProfitCr: 580, ebitdaCr: 1552, opMarginPct: 7.0, eps: 22.6, ocfCr: 1120 },
      { period: 'FY26', revenueCr: 25410, netProfitCr: 799, ebitdaCr: 1906, opMarginPct: 7.5, eps: 31.1, ocfCr: 1410 },
    ],
  },
  {
    symbol: 'SIEMENS',
    name: 'Siemens Ltd',
    kind: 'equity',
    sector: 'Electrification & Signalling',
    exchange: 'NSE',
    ltp: 6988.0,
    open: 6860.0,
    high: 7024.0,
    low: 6832.0,
    prevClose: 6855.0,
    changeAbs: 133.0,
    changePct: 1.94,
    volume: 418500,
    tradedValueCr: 292.4,
    bid: 6986.0,
    ask: 6990.0,
    high52W: 8129.0,
    low52W: 4950.0,
    lowerCircuit: 6169.5,
    upperCircuit: 7540.5,
    tradingStatus: 'Normal Market Closed (Sample EOD)',
    feedType: 'EOD',
    verification: 'Delayed',
    lastUpdated: '23 Dec 2026, 15:30 IST',
    sourceName: 'NSE EOD Sample (Verify via Exchange)',
    sourceUrl: 'https://www.nseindia.com/',
    peRatio: 64.5,
    pbRatio: 14.2,
    roePct: 19.4,
    rocePct: 26.8,
    debtToEquity: 0.0,
    epsInr: 108.34,
    revenueGrowthPct: 13.7,
    profitGrowthPct: 17.8,
    operatingMarginPct: 14.7,
    promoterHoldingPct: 75.0,
    reportingPeriod: 'FY26 Annual (Sample)',
    fundamentalSource: 'BSE Filing Reference (Sample)',
    volumeRatioVsAvg: 1.62,
    fiiBias: 'Accumulating',
    sentimentSummary: 'Debt-free electrification leader with confirmed DFCCIL signalling win; premium valuation multiple increases drawdown sensitivity.',
    sentimentScore: 67,
    volatilityAnnualPct: 25.1,
    companyId: 'cmp-siemens',
    quarterlyFinancials: [
      { period: 'Q3 FY26', revenueCr: 6980, netProfitCr: 745, ebitdaCr: 1012, opMarginPct: 14.5, eps: 20.9 },
      { period: 'Q4 FY26', revenueCr: 7640, netProfitCr: 842, ebitdaCr: 1146, opMarginPct: 15.0, eps: 23.6 },
      { period: 'Q1 FY27', revenueCr: 6810, netProfitCr: 718, ebitdaCr: 988, opMarginPct: 14.5, eps: 20.1 },
      { period: 'Q2 FY27', revenueCr: 7420, netProfitCr: 805, ebitdaCr: 1090, opMarginPct: 14.7, eps: 22.6 },
    ],
    yearlyFinancials: [
      { period: 'FY23', revenueCr: 19554, netProfitCr: 1962, ebitdaCr: 2484, opMarginPct: 12.7, eps: 55.1, ocfCr: 1412 },
      { period: 'FY24', revenueCr: 22240, netProfitCr: 2480, ebitdaCr: 3091, opMarginPct: 13.9, eps: 69.6, ocfCr: 1980 },
      { period: 'FY25', revenueCr: 25180, netProfitCr: 2945, ebitdaCr: 3601, opMarginPct: 14.3, eps: 82.7, ocfCr: 2410 },
      { period: 'FY26', revenueCr: 28640, netProfitCr: 3470, ebitdaCr: 4210, opMarginPct: 14.7, eps: 97.4, ocfCr: 2890 },
    ],
  },
  {
    symbol: 'TATASTEEL',
    name: 'Tata Steel Ltd',
    kind: 'equity',
    sector: 'Metals & Steel',
    exchange: 'NSE',
    ltp: 155.8,
    open: 156.9,
    high: 157.45,
    low: 154.6,
    prevClose: 156.3,
    changeAbs: -0.5,
    changePct: -0.32,
    volume: 25910000,
    tradedValueCr: 403.7,
    bid: 155.75,
    ask: 155.85,
    high52W: 184.6,
    low52W: 128.2,
    lowerCircuit: 140.65,
    upperCircuit: 171.95,
    tradingStatus: 'Normal Market Closed (Sample EOD)',
    feedType: 'EOD',
    verification: 'Delayed',
    lastUpdated: '23 Dec 2026, 15:30 IST',
    sourceName: 'NSE EOD Sample (Verify via Exchange)',
    sourceUrl: 'https://www.nseindia.com/',
    peRatio: 18.4,
    pbRatio: 2.08,
    roePct: 10.9,
    rocePct: 11.4,
    debtToEquity: 0.76,
    epsInr: 8.47,
    revenueGrowthPct: 5.3,
    profitGrowthPct: 14.8,
    operatingMarginPct: 12.7,
    promoterHoldingPct: 33.2,
    reportingPeriod: 'Q2 FY27 (Sample)',
    fundamentalSource: 'BSE Filing Reference (Sample)',
    volumeRatioVsAvg: 0.86,
    fiiBias: 'Distributing',
    sentimentSummary: 'Domestic rebar demand stable from highway corridors; global HRC export pricing and elevated leverage cap near-term re-rating.',
    sentimentScore: 48,
    volatilityAnnualPct: 29.8,
    companyId: 'cmp-tata-steel',
    quarterlyFinancials: [
      { period: 'Q3 FY26', revenueCr: 61800, netProfitCr: 2340, ebitdaCr: 7620, opMarginPct: 12.3, eps: 1.88 },
      { period: 'Q4 FY26', revenueCr: 64900, netProfitCr: 2980, ebitdaCr: 8410, opMarginPct: 13.0, eps: 2.39 },
      { period: 'Q1 FY27', revenueCr: 60400, netProfitCr: 2150, ebitdaCr: 7490, opMarginPct: 12.4, eps: 1.72 },
      { period: 'Q2 FY27', revenueCr: 63200, netProfitCr: 2680, ebitdaCr: 8040, opMarginPct: 12.7, eps: 2.15 },
    ],
    yearlyFinancials: [
      { period: 'FY23', revenueCr: 243353, netProfitCr: 8075, ebitdaCr: 32300, opMarginPct: 13.3, eps: 6.6, ocfCr: 21683 },
      { period: 'FY24', revenueCr: 229171, netProfitCr: 4909, ebitdaCr: 22309, opMarginPct: 9.7, eps: 3.9, ocfCr: 20301 },
      { period: 'FY25', revenueCr: 238450, netProfitCr: 8820, ebitdaCr: 27840, opMarginPct: 11.7, eps: 7.1, ocfCr: 22900 },
      { period: 'FY26', revenueCr: 251200, netProfitCr: 10540, ebitdaCr: 31900, opMarginPct: 12.7, eps: 8.4, ocfCr: 25400 },
    ],
  },
];

/**
 * Deterministic seeded PRNG for reproducible OHLCV series ending at each instrument's exact LTP.
 */
function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function generateCandles(instrument: TraderInstrument, timeframe: Timeframe, count = 72): CandleBar[] {
  const tfMult: Record<Timeframe, number> = {
    '1m': 0.0018,
    '5m': 0.0034,
    '15m': 0.0055,
    '1H': 0.009,
    '1D': 0.0155,
    '1W': 0.032,
  };
  const stepLabels: Record<Timeframe, (i: number) => string> = {
    '1m': (i) => {
      const total = 9 * 60 + 15 + (i % 375);
      return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    },
    '5m': (i) => {
      const total = 9 * 60 + 15 + i * 5;
      return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    },
    '15m': (i) => {
      const day = 19 + Math.floor(i / 25);
      const mins = 9 * 60 + 15 + (i % 25) * 15;
      return `${day}D ${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
    },
    '1H': (i) => `D-${Math.max(0, Math.floor((count - i) / 6))} ${String(9 + (i % 6)).padStart(2, '0')}:15`,
    '1D': (i) => {
      const d = new Date('2026-12-23T00:00:00Z');
      d.setUTCDate(d.getUTCDate() - (count - 1 - i));
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    },
    '1W': (i) => {
      const d = new Date('2026-12-23T00:00:00Z');
      d.setUTCDate(d.getUTCDate() - (count - 1 - i) * 7);
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    },
  };

  let hash = 0;
  const key = `${instrument.symbol}-${timeframe}`;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) % 99991;
  const rand = seededRandom(hash + 17);
  const vol = tfMult[timeframe];

  // Build backwards-aligned price path ending exactly at LTP
  const closes: number[] = [instrument.ltp];
  for (let i = 1; i < count; i++) {
    const drift = instrument.changePct >= 0 ? 0.0005 : -0.0003;
    const ret = (rand() - 0.48) * vol * 1.9 + drift;
    closes.unshift(Number((closes[0] / (1 + ret)).toFixed(2)));
  }

  const baseVol = Math.max(instrument.volume / 24, 15000);

  return closes.map((close, i) => {
    const prev = i === 0 ? close * (1 - (rand() - 0.5) * vol) : closes[i - 1];
    const open = i === count - 1 ? instrument.open : Number(prev.toFixed(2));
    const wickUp = rand() * vol * close * 0.85;
    const wickDn = rand() * vol * close * 0.85;
    const high = i === count - 1 ? instrument.high : Number((Math.max(open, close) + wickUp).toFixed(2));
    const low = i === count - 1 ? instrument.low : Number((Math.min(open, close) - wickDn).toFixed(2));
    const volume = Math.round(baseVol * (0.55 + rand() * 1.45));
    return {
      time: stepLabels[timeframe](i),
      open,
      high,
      low,
      close,
      volume,
    };
  });
}

export const FII_DII_DAILY: FiiDiiRow[] = [
  { date: '2026-12-23', label: '23 Dec', fiiBuyCr: 11842, fiiSellCr: 13268, fiiNetCr: -1426, diiBuyCr: 13910, diiSellCr: 11240, diiNetCr: 2670, derivativesFiiNetCr: 1180, status: 'Provisional', source: 'NSE Market Data (Sample)', sourceUrl: 'https://data.nseindia.com/cash-segment' },
  { date: '2026-12-20', label: '20 Dec', fiiBuyCr: 12450, fiiSellCr: 11610, fiiNetCr: 840, diiBuyCr: 10840, diiSellCr: 10420, diiNetCr: 420, derivativesFiiNetCr: 2150, status: 'Final', source: 'NSE Market Data (Sample)', sourceUrl: 'https://data.nseindia.com/cash-segment' },
  { date: '2026-12-19', label: '19 Dec', fiiBuyCr: 10120, fiiSellCr: 12890, fiiNetCr: -2770, diiBuyCr: 14120, diiSellCr: 10880, diiNetCr: 3240, derivativesFiiNetCr: -1940, status: 'Final', source: 'NSE Market Data (Sample)', sourceUrl: 'https://data.nseindia.com/cash-segment' },
  { date: '2026-12-18', label: '18 Dec', fiiBuyCr: 13180, fiiSellCr: 12410, fiiNetCr: 770, diiBuyCr: 11650, diiSellCr: 11120, diiNetCr: 530, derivativesFiiNetCr: 890, status: 'Final', source: 'NSE Market Data (Sample)', sourceUrl: 'https://data.nseindia.com/cash-segment' },
  { date: '2026-12-17', label: '17 Dec', fiiBuyCr: 14210, fiiSellCr: 16480, fiiNetCr: -2270, diiBuyCr: 15290, diiSellCr: 12180, diiNetCr: 3110, derivativesFiiNetCr: -3210, status: 'Final', source: 'NSE Market Data (Sample)', sourceUrl: 'https://data.nseindia.com/cash-segment' },
  { date: '2026-12-16', label: '16 Dec', fiiBuyCr: 11520, fiiSellCr: 10890, fiiNetCr: 630, diiBuyCr: 12410, diiSellCr: 11260, diiNetCr: 1150, derivativesFiiNetCr: 640, status: 'Final', source: 'NSE Market Data (Sample)', sourceUrl: 'https://data.nseindia.com/cash-segment' },
  { date: '2026-12-13', label: '13 Dec', fiiBuyCr: 12940, fiiSellCr: 11810, fiiNetCr: 1130, diiBuyCr: 10960, diiSellCr: 10190, diiNetCr: 770, derivativesFiiNetCr: 1420, status: 'Final', source: 'NSE Market Data (Sample)', sourceUrl: 'https://data.nseindia.com/cash-segment' },
];

export const FII_DII_WEEKLY: FiiDiiRow[] = [
  { date: '2026-W52', label: 'Wk 23 Dec', fiiBuyCr: 58920, fiiSellCr: 62450, fiiNetCr: -3530, diiBuyCr: 65810, diiSellCr: 56420, diiNetCr: 9390, derivativesFiiNetCr: -1080, status: 'Provisional', source: 'NSE Cash/F&O (Sample)', sourceUrl: 'https://data.nseindia.com/cash-segment' },
  { date: '2026-W51', label: 'Wk 16 Dec', fiiBuyCr: 62140, fiiSellCr: 58980, fiiNetCr: 3160, diiBuyCr: 59420, diiSellCr: 56100, diiNetCr: 3320, derivativesFiiNetCr: 4210, status: 'Final', source: 'NSE Cash/F&O (Sample)', sourceUrl: 'https://data.nseindia.com/cash-segment' },
  { date: '2026-W50', label: 'Wk 09 Dec', fiiBuyCr: 54800, fiiSellCr: 60120, fiiNetCr: -5320, diiBuyCr: 63200, diiSellCr: 54810, diiNetCr: 8390, derivativesFiiNetCr: -2840, status: 'Final', source: 'NSE Cash/F&O (Sample)', sourceUrl: 'https://data.nseindia.com/cash-segment' },
  { date: '2026-W49', label: 'Wk 02 Dec', fiiBuyCr: 60400, fiiSellCr: 57200, fiiNetCr: 3200, diiBuyCr: 58100, diiSellCr: 55900, diiNetCr: 2200, derivativesFiiNetCr: 1960, status: 'Final', source: 'NSE Cash/F&O (Sample)', sourceUrl: 'https://data.nseindia.com/cash-segment' },
];

export const FII_DII_MONTHLY: FiiDiiRow[] = [
  { date: '2026-12', label: 'Dec 26', fiiBuyCr: 236260, fiiSellCr: 238750, fiiNetCr: -2490, diiBuyCr: 246530, diiSellCr: 223230, diiNetCr: 23300, derivativesFiiNetCr: 2250, status: 'Provisional', source: 'SEBI / NSE (Sample)', sourceUrl: 'https://www.sebi.gov.in/curation/equity_cash_market.html' },
  { date: '2026-11', label: 'Nov 26', fiiBuyCr: 248900, fiiSellCr: 256400, fiiNetCr: -7500, diiBuyCr: 261200, diiSellCr: 229800, diiNetCr: 31400, derivativesFiiNetCr: -4820, status: 'Final', source: 'SEBI / NSE (Sample)', sourceUrl: 'https://www.sebi.gov.in/curation/equity_cash_market.html' },
  { date: '2026-10', label: 'Oct 26', fiiBuyCr: 269400, fiiSellCr: 254100, fiiNetCr: 15300, diiBuyCr: 239800, diiSellCr: 226400, diiNetCr: 13400, derivativesFiiNetCr: 8910, status: 'Final', source: 'SEBI / NSE (Sample)', sourceUrl: 'https://www.sebi.gov.in/curation/equity_cash_market.html' },
  { date: '2026-09', label: 'Sep 26', fiiBuyCr: 258200, fiiSellCr: 249800, fiiNetCr: 8400, diiBuyCr: 242100, diiSellCr: 228900, diiNetCr: 13200, derivativesFiiNetCr: 5140, status: 'Final', source: 'SEBI / NSE (Sample)', sourceUrl: 'https://www.sebi.gov.in/curation/equity_cash_market.html' },
];

export function buildFnoSnapshot(symbol: string, expiry = '31 Dec 2026'): FnoSnapshot {
  const inst = TRADER_INSTRUMENTS.find((i) => i.symbol === symbol) || TRADER_INSTRUMENTS[0];
  const step = symbol === 'NIFTY 50' ? 50 : symbol === 'BANKNIFTY' ? 100 : symbol === 'LT' ? 50 : 20;
  const lotSize = symbol === 'NIFTY 50' ? 25 : symbol === 'BANKNIFTY' ? 15 : symbol === 'LT' ? 150 : 250;
  const atmStrike = Math.round(inst.ltp / step) * step;
  const daysMult = expiry === '31 Dec 2026' ? 1 : expiry === '07 Jan 2027' ? 1.35 : 1.9;
  const baseIv = inst.kind === 'index' ? 13.8 : 22.4;

  const chain: OptionStrikeRow[] = [];
  let totalCallOi = 0;
  let totalPutOi = 0;

  for (let k = -5; k <= 5; k++) {
    const strike = atmStrike + k * step;
    const dist = (strike - inst.ltp) / inst.ltp;
    const iv = Number((baseIv + Math.abs(dist) * 185 + (k < 0 ? 1.4 : 0.4)).toFixed(1));
    const callIntrinsic = Math.max(0, inst.ltp - strike);
    const putIntrinsic = Math.max(0, strike - inst.ltp);
    const timeVal = inst.ltp * (iv / 100) * 0.055 * Math.sqrt(daysMult) * Math.exp(-Math.abs(dist) * 16);

    const callOiBase = inst.kind === 'index' ? 3800000 : 420000;
    const putOiBase = inst.kind === 'index' ? 4150000 : 395000;
    const callOi = Math.round(callOiBase * (k >= 0 ? 1.15 - Math.abs(k - 2) * 0.14 : 0.45 + (k + 5) * 0.08));
    const putOi = Math.round(putOiBase * (k <= 0 ? 1.18 - Math.abs(k + 2) * 0.14 : 0.42 + (5 - k) * 0.09));
    totalCallOi += callOi;
    totalPutOi += putOi;

    const callDelta = Number(Math.max(0.05, Math.min(0.95, 0.5 - dist * 11)).toFixed(2));
    const putDelta = Number((callDelta - 1).toFixed(2));
    const gamma = Number((0.0022 * Math.exp(-Math.abs(k) * 0.45)).toFixed(4));
    const theta = Number((-(timeVal * 0.11)).toFixed(2));
    const vega = Number((inst.ltp * 0.0011 * Math.exp(-Math.abs(k) * 0.35)).toFixed(2));

    chain.push({
      strike,
      callOi,
      callChgOi: Math.round(callOi * (k > 0 ? 0.082 : -0.041)),
      callVol: Math.round(callOi * 0.44),
      callIv: iv,
      callLtp: Number((callIntrinsic + timeVal).toFixed(2)),
      callDelta,
      callTheta: theta,
      callGamma: gamma,
      callVega: vega,
      callBuildup: k > 1 ? 'Short Buildup' : k < 0 ? 'Short Covering' : 'Long Buildup',
      putOi,
      putChgOi: Math.round(putOi * (k < 0 ? 0.094 : -0.032)),
      putVol: Math.round(putOi * 0.41),
      putIv: Number((iv + 0.6).toFixed(1)),
      putLtp: Number((putIntrinsic + timeVal * 0.96).toFixed(2)),
      putDelta,
      putTheta: theta,
      putGamma: gamma,
      putVega: vega,
      putBuildup: k < -1 ? 'Short Buildup' : k > 0 ? 'Long Unwinding' : 'Long Buildup',
    });
  }

  // Compute exact Max Pain strike minimizing total option writer payout
  let maxPain = atmStrike;
  let minPayout = Infinity;
  chain.forEach((cand) => {
    const payout = chain.reduce((sum, row) => {
      const cPay = Math.max(0, cand.strike - row.strike) * row.callOi;
      const pPay = Math.max(0, row.strike - cand.strike) * row.putOi;
      return sum + cPay + pPay;
    }, 0);
    if (payout < minPayout) {
      minPayout = payout;
      maxPain = cand.strike;
    }
  });

  const futuresPremium = inst.ltp * 0.0042 * daysMult;

  return {
    symbol: inst.symbol,
    spot: inst.ltp,
    futuresPrice: Number((inst.ltp + futuresPremium).toFixed(2)),
    expiry,
    availableExpiries: ['31 Dec 2026', '07 Jan 2027', '28 Jan 2027'],
    lotSize,
    atmIv: baseIv,
    pcr: Number((totalPutOi / Math.max(totalCallOi, 1)).toFixed(2)),
    maxPain,
    lastUpdated: '23 Dec 2026, 15:30 IST',
    source: 'NSE Options Chain (Sample / Estimated Greeks)',
    sourceUrl: 'https://www.nseindia.com/option-chain',
    verification: 'Estimated',
    chain,
  };
}

export const MARKET_ANNOUNCEMENTS: MarketAnnouncement[] = [
  {
    id: 'ann-1',
    symbol: 'LT',
    companyName: 'Larsen & Toubro Ltd',
    category: 'Contract / Order Win',
    headline: 'Transportation Infra IC confirms ₹1,588 Cr NHAI Package IV civil EPC award',
    summary: 'Award summary logged in sample CPPP archive; execution timeline spans 30 months with price-escalation provisions on select steel grades.',
    timestamp: '23 Dec 2026, 16:45 IST',
    verification: 'Verified',
    source: 'BSE / CPPP Award Summary (Sample)',
    sourceUrl: 'https://www.eprocure.gov.in/',
  },
  {
    id: 'ann-2',
    symbol: 'POLYCAB',
    companyName: 'Polycab India Ltd',
    category: 'Bulk / Block Deal',
    headline: 'Institutional block print of ₹142 Cr executed near ₹6,410 reference band',
    summary: 'Buyer identity pending final exchange disclosure sheet; monitor next-day institutional flow table for confirmation.',
    timestamp: '23 Dec 2026, 14:20 IST',
    verification: 'Delayed',
    source: 'NSE Bulk/Block Deals (Sample)',
    sourceUrl: 'https://data.nseindia.com/cash-segment',
  },
  {
    id: 'ann-3',
    symbol: 'RELIANCE',
    companyName: 'Reliance Industries Ltd',
    category: 'Quarterly Results',
    headline: 'Board schedules Q3 FY27 financial results review window for mid-January 2027',
    summary: 'Focus variables include telecom ARPU progression, retail store additions, and refining gross margin realization.',
    timestamp: '22 Dec 2026, 18:10 IST',
    verification: 'Verified',
    source: 'BSE Corporate Filing (Sample)',
    sourceUrl: 'https://www.bseindia.com/',
  },
  {
    id: 'ann-4',
    symbol: 'SIEMENS',
    companyName: 'Siemens Ltd',
    category: 'Dividend',
    headline: 'Final dividend recommendation subject to AGM approval in Q1 2027',
    summary: 'Dividend yield remains modest relative to share price; primary thesis tied to electrification & rail signalling backlog execution.',
    timestamp: '21 Dec 2026, 17:30 IST',
    verification: 'Verified',
    source: 'NSE Corporate Actions (Sample)',
    sourceUrl: 'https://www.nseindia.com/',
  },
  {
    id: 'ann-5',
    symbol: 'TATASTEEL',
    companyName: 'Tata Steel Ltd',
    category: 'Regulatory Notice',
    headline: 'Ministry of Steel monitoring notice on import parity & quality control orders',
    summary: 'Policy adjustments affect domestic HRC realizations; verify final gazette notification before updating margin assumptions.',
    timestamp: '20 Dec 2026, 11:00 IST',
    verification: 'Unverified',
    source: 'Regulatory Discovery Feed (Sample)',
    sourceUrl: 'https://www.sebi.gov.in/',
  },
  {
    id: 'ann-6',
    symbol: 'NIFTY 50',
    companyName: 'Macro / RBI',
    category: 'Economic Calendar',
    headline: 'Monthly WPI industrial inputs & core infrastructure index release scheduled',
    summary: 'Cement, steel, and copper WPI trends directly influence fixed-price EPC contractor gross margins.',
    timestamp: '28 Dec 2026, 12:00 IST (Upcoming)',
    verification: 'Estimated',
    source: 'MoSPI / OEA Release Calendar',
    sourceUrl: 'https://eaindustry.nic.in/',
  },
];

export const INITIAL_HOLDINGS: HoldingRecord[] = [
  { id: 'h-1', symbol: 'LT', qty: 25, avgPrice: 3310.0, sector: 'EPC & Infrastructure', addedAt: '2026-09-14' },
  { id: 'h-2', symbol: 'POLYCAB', qty: 12, avgPrice: 6120.0, sector: 'Cables & Electricals', addedAt: '2026-10-03' },
  { id: 'h-3', symbol: 'RELIANCE', qty: 40, avgPrice: 1265.0, sector: 'Energy, Retail & Telecom', addedAt: '2026-11-18' },
];

export const INITIAL_TRADE_JOURNAL: TradeJournalEntry[] = [
  {
    id: 'tj-1',
    date: '2026-12-19',
    symbol: 'POLYCAB',
    direction: 'Long',
    entryPrice: 6220,
    exitPrice: 6410,
    qty: 10,
    charges: 184,
    strategy: 'EMA 20 Pullback + Volume Breakout',
    mistakes: 'None',
    notes: 'Held stop-loss below 20-day EMA; exited at prior swing high.',
  },
  {
    id: 'tj-2',
    date: '2026-12-16',
    symbol: 'KEC',
    direction: 'Long',
    entryPrice: 928,
    exitPrice: 904,
    qty: 60,
    charges: 132,
    strategy: 'Breakout Anticipation',
    mistakes: 'Entered before candle close above resistance',
    notes: 'Stopped out on weak follow-through volume.',
  },
  {
    id: 'tj-3',
    date: '2026-12-11',
    symbol: 'LT',
    direction: 'Long',
    entryPrice: 3390,
    exitPrice: 3510,
    qty: 15,
    charges: 162,
    strategy: 'Contract Award + Support Bounce',
    mistakes: 'Booked half early before R1 target',
    notes: 'Clean R:R setup backed by CPPP award notice.',
  },
];

export interface MarketIntelScore {
  symbol: string;
  asOf: string;
  categories: Array<{
    name: 'Technical Strength' | 'Fundamental Strength' | 'Institutional Activity' | 'Market Sentiment' | 'Risk & Volatility';
    score: number; // 0..100
    status: VerificationStatus;
    methodology: string;
    evidence: string;
  }>;
  compositeNote: string;
}

export function computeMarketIntelScore(inst: TraderInstrument): MarketIntelScore {
  const pctFrom52Low = (inst.ltp - inst.low52W) / Math.max(inst.high52W - inst.low52W, 1);
  const techScore = Math.round(
    Math.min(92, Math.max(28, 42 + pctFrom52Low * 34 + inst.changePct * 5 + (inst.volumeRatioVsAvg - 1) * 14))
  );

  let fundScore = 55;
  let fundEvidence = 'Index-level P/E & P/B composite valuation';
  if (inst.kind === 'equity') {
    const roeBonus = (inst.roePct || 10) * 1.1;
    const growthBonus = (inst.profitGrowthPct || 8) * 0.9;
    const debtPenalty = (inst.debtToEquity || 0) * 14;
    fundScore = Math.round(Math.min(94, Math.max(30, 38 + roeBonus + growthBonus - debtPenalty)));
    fundEvidence = `ROE ${inst.roePct}% · Profit growth ${inst.profitGrowthPct}% · D/E ${inst.debtToEquity} (${inst.reportingPeriod})`;
  } else {
    fundEvidence = `P/E ${inst.peRatio} · P/B ${inst.pbRatio} (${inst.reportingPeriod})`;
  }

  const instScore = inst.fiiBias === 'Accumulating' ? 74 : inst.fiiBias === 'Distributing' ? 38 : 54;
  const riskScore = Math.round(Math.min(90, Math.max(25, 100 - inst.volatilityAnnualPct * 1.85)));

  return {
    symbol: inst.symbol,
    asOf: inst.lastUpdated,
    categories: [
      {
        name: 'Technical Strength',
        score: techScore,
        status: 'Estimated',
        methodology: '52W range position + intraday momentum + relative volume ratio',
        evidence: `LTP ₹${inst.ltp.toLocaleString('en-IN')} · Vol ${inst.volumeRatioVsAvg}x avg · ${inst.changePct >= 0 ? '+' : ''}${inst.changePct}% day`,
      },
      {
        name: 'Fundamental Strength',
        score: fundScore,
        status: inst.kind === 'equity' ? 'Delayed' : 'Estimated',
        methodology: 'ROE, earnings growth, and leverage weighting (sample filings)',
        evidence: fundEvidence,
      },
      {
        name: 'Institutional Activity',
        score: instScore,
        status: 'Estimated',
        methodology: 'FII/DII bias derived from sample cash & derivatives positioning',
        evidence: `FII bias: ${inst.fiiBias} · Latest cash flow table dated 23 Dec 2026 (Provisional)`,
      },
      {
        name: 'Market Sentiment',
        score: inst.sentimentScore,
        status: 'Estimated',
        methodology: 'Corporate filings, contract visibility, and input-cost tone',
        evidence: inst.sentimentSummary,
      },
      {
        name: 'Risk & Volatility',
        score: riskScore,
        status: 'Estimated',
        methodology: 'Higher score indicates lower annualised volatility drawdown risk',
        evidence: `Annualised sample volatility ${inst.volatilityAnnualPct}% · Spread ₹${(inst.ask - inst.bid).toFixed(2)}`,
      },
    ],
    compositeNote:
      'Independent category scores summarize current evidence — they are NOT a guaranteed prediction or automatic buy/sell instruction.',
  };
}
