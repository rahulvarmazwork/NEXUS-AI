import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BookmarkPlus,
  Calculator,
  CheckCircle2,
  Download,
  RotateCcw,
  ShieldAlert,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { TRADER_INSTRUMENTS } from '../../data/traderData';
import { estimateIndianCharges, type ChargeSegment } from '../../utils/technicals';
import {
  DEFAULT_LOT_SIZES,
  calculateTradeRisk,
  type ExchangeCode,
  type InstrumentType,
  type QuantityMode,
  type RiskCalculatorInput,
  type RiskCalculatorResult,
  type TradeDirection,
} from '../../utils/riskCalculator';
import { exportToCsv, formatInr } from '../../utils/formatters';
import { DataNoticeBar, PageHeader, VerificationTag } from '../../components/common/Primitives';

const HISTORY_KEY = 'nexus_risk_calc_history_v1';
const MAX_HISTORY = 25;

const RISK_PRESETS = ['0.5', '1', '1.5', '2'] as const;
const RR_PRESETS = [1, 2, 3] as const;

interface SavedCalculation extends RiskCalculatorResult {
  id: string;
  savedAt: string;
}

function buildDefaultForm(initialEntry?: number): RiskCalculatorInput {
  if (initialEntry && Number.isFinite(initialEntry) && initialEntry > 0) {
    return {
      symbol: 'RELIANCE',
      instrumentType: 'equity',
      exchange: 'NSE',
      direction: 'LONG',
      capital: '100000',
      entryPrice: initialEntry.toFixed(2),
      stopLossPrice: (initialEntry * 0.98).toFixed(2),
      targetPrice: (initialEntry * 1.06).toFixed(2),
      riskPercent: '1',
      quantityMode: 'auto',
      manualQuantity: '',
      lotSize: '1',
      estimatedCharges: '20',
    };
  }
  return {
    symbol: 'RELIANCE',
    instrumentType: 'equity',
    exchange: 'NSE',
    direction: 'LONG',
    capital: '100000',
    entryPrice: '500',
    stopLossPrice: '490',
    targetPrice: '530',
    riskPercent: '1',
    quantityMode: 'auto',
    manualQuantity: '',
    lotSize: '1',
    estimatedCharges: '20',
  };
}

function mapToChargeSegment(instrumentType: InstrumentType): ChargeSegment {
  if (instrumentType === 'futures') return 'futures';
  if (instrumentType === 'options') return 'options';
  return 'equity_intraday';
}

function loadHistory(): SavedCalculation[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

export function RiskCalculatorPage({ initialEntry }: { initialEntry?: number }) {
  const [form, setForm] = useState<RiskCalculatorInput>(() => buildDefaultForm(initialEntry));
  const [result, setResult] = useState<RiskCalculatorResult | null>(() => {
    const initial = calculateTradeRisk(buildDefaultForm(initialEntry));
    return initial.ok ? initial.result : null;
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [isCalculating, setIsCalculating] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [chargeBreakdown, setChargeBreakdown] = useState<ReturnType<typeof estimateIndianCharges> | null>(null);
  const [history, setHistory] = useState<SavedCalculation[]>(() => loadHistory());

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const calcTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      /* ignore quota errors */
    }
  }, [history]);

  useEffect(() => {
    return () => {
      if (calcTimerRef.current !== null) window.clearTimeout(calcTimerRef.current);
    };
  }, []);

  const flashNote = (msg: string) => {
    setStatusNote(msg);
    window.setTimeout(() => setStatusNote((prev) => (prev === msg ? null : prev)), 2600);
  };

  const updateField = <K extends keyof RiskCalculatorInput>(key: K, value: RiskCalculatorInput[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'symbol' && next.instrumentType !== 'equity') {
        const upper = String(value).trim().toUpperCase();
        if (DEFAULT_LOT_SIZES[upper]) {
          next.lotSize = String(DEFAULT_LOT_SIZES[upper]);
        }
      }
      if (key === 'instrumentType') {
        if (value === 'equity') {
          next.lotSize = '1';
        } else {
          const upper = next.symbol.trim().toUpperCase();
          next.lotSize = String(DEFAULT_LOT_SIZES[upper] ?? 75);
        }
      }
      return next;
    });
    setHasUnsavedChanges(true);
    setChargeBreakdown(null);
  };

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    if (isCalculating) return;
    setIsCalculating(true);

    if (calcTimerRef.current !== null) window.clearTimeout(calcTimerRef.current);
    calcTimerRef.current = window.setTimeout(() => {
      const outcome = calculateTradeRisk(form);
      if (!outcome.ok || !outcome.result) {
        setErrors(outcome.errors);
        setResult(null); // Never display stale valid results alongside validation errors
        setHasUnsavedChanges(false);
      } else {
        setErrors([]);
        setResult(outcome.result);
        setHasUnsavedChanges(false);
        if (window.innerWidth < 1024 && resultsRef.current) {
          resultsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
      setIsCalculating(false);
      calcTimerRef.current = null;
    }, 120);
  };

  const handleApplyRrPreset = (rr: number) => {
    const entryNum = Number(String(form.entryPrice).trim());
    const slNum = Number(String(form.stopLossPrice).trim());
    if (!Number.isFinite(entryNum) || !Number.isFinite(slNum) || entryNum <= 0 || slNum <= 0) {
      setErrors(['Enter valid positive Entry and Stop-Loss prices before applying an R:R target preset.']);
      return;
    }
    const distance = Math.abs(entryNum - slNum);
    if (distance <= 0) {
      setErrors(['Stop-Loss must be different from Entry price to compute an R:R target.']);
      return;
    }
    const targetVal = form.direction === 'LONG' ? entryNum + distance * rr : entryNum - distance * rr;
    if (targetVal <= 0) {
      setErrors(['Computed target price is ₹0 or negative for this stop-loss distance.']);
      return;
    }
    setErrors([]);
    updateField('targetPrice', targetVal.toFixed(2));
  };

  const handleAutoEstimateCharges = () => {
    const preview = calculateTradeRisk({ ...form, estimatedCharges: '0' });
    if (!preview.ok || !preview.result) {
      setErrors(preview.errors.length > 0 ? preview.errors : ['Enter valid trade values first to estimate statutory charges.']);
      return;
    }
    const est = estimateIndianCharges(
      preview.result.entryPrice,
      preview.result.targetPrice,
      preview.result.recommendedQuantity,
      mapToChargeSegment(form.instrumentType)
    );
    setErrors([]);
    setChargeBreakdown(est);
    setForm((prev) => ({ ...prev, estimatedCharges: est.totalCharges.toFixed(2) }));
    setHasUnsavedChanges(true);
    flashNote(`Estimated statutory charges: ${formatInr(est.totalCharges)}. Click CALCULATE RISK to refresh results.`);
  };

  const handleReset = () => {
    const defaults = buildDefaultForm();
    setForm(defaults);
    setChargeBreakdown(null);
    setErrors([]);
    const fresh = calculateTradeRisk(defaults);
    setResult(fresh.ok ? fresh.result : null);
    setHasUnsavedChanges(false);
    flashNote('Reset to default ₹100,000 example.');
  };

  const handleClear = () => {
    setForm((prev) => ({
      ...prev,
      capital: '',
      entryPrice: '',
      stopLossPrice: '',
      targetPrice: '',
      riskPercent: '',
      manualQuantity: '',
      estimatedCharges: '',
    }));
    setChargeBreakdown(null);
    setErrors([]);
    setResult(null);
    setHasUnsavedChanges(false);
    flashNote('Cleared numeric inputs.');
  };

  const handleSave = () => {
    if (!result) return;
    const entry: SavedCalculation = {
      ...result,
      id: `rc-${Date.now()}`,
      savedAt: new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
    };
    setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY));
    flashNote(`Saved ${entry.symbol} (${entry.direction}) plan to local history.`);
  };

  const handleLoadHistory = (item: SavedCalculation) => {
    const nextForm: RiskCalculatorInput = {
      symbol: item.symbol,
      instrumentType: item.instrumentType,
      exchange: item.exchange,
      direction: item.direction,
      capital: String(item.capital),
      entryPrice: String(item.entryPrice),
      stopLossPrice: String(item.stopLossPrice),
      targetPrice: String(item.targetPrice),
      riskPercent: String(item.riskPercent),
      quantityMode: item.quantityMode,
      manualQuantity: item.quantityMode === 'manual' ? String(item.recommendedQuantity) : '',
      lotSize: String(item.lotSize),
      estimatedCharges: String(item.estimatedCharges),
    };
    setForm(nextForm);
    setErrors([]);
    setChargeBreakdown(null);
    setHasUnsavedChanges(false);
    const recalculated = calculateTradeRisk(nextForm);
    setResult(recalculated.ok ? recalculated.result : null);
    flashNote(`Loaded saved calculation for ${item.symbol}.`);
  };

  const handleDeleteHistory = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const handleExportCurrentCsv = () => {
    if (!result) return;
    exportToCsv(
      `nexus-risk-plan-${result.symbol.toLowerCase()}.csv`,
      [
        'Symbol',
        'Instrument',
        'Exchange',
        'Direction',
        'Capital (INR)',
        'Risk %',
        'Risk Amount (INR)',
        'Entry (INR)',
        'Stop-Loss (INR)',
        'Target (INR)',
        'Risk/Unit (INR)',
        'Reward/Unit (INR)',
        'Quantity',
        'Lot Size',
        'Lots',
        'Position Value (INR)',
        'Capital Exposure %',
        'Gross Loss (INR)',
        'Gross Profit (INR)',
        'R:R Ratio',
        'Charges (INR)',
        'Net Loss (INR)',
        'Net Profit (INR)',
        'Breakeven (INR)',
      ],
      [
        [
          result.symbol,
          result.instrumentType,
          result.exchange,
          result.direction,
          result.capital,
          result.riskPercent,
          result.riskAmount,
          result.entryPrice,
          result.stopLossPrice,
          result.targetPrice,
          result.riskPerUnit,
          result.rewardPerUnit,
          result.recommendedQuantity,
          result.lotSize,
          result.lots,
          result.positionValue,
          result.capitalExposurePct,
          result.grossLoss,
          result.grossProfit,
          `1:${result.riskRewardRatio.toFixed(2)}`,
          result.estimatedCharges,
          result.netLoss,
          result.netProfit,
          result.breakevenPrice,
        ],
      ]
    );
  };

  const handleExportHistoryCsv = () => {
    if (history.length === 0) return;
    exportToCsv(
      'nexus-risk-history.csv',
      ['Saved At', 'Symbol', 'Direction', 'Instrument', 'Capital', 'Risk %', 'Entry', 'Stop-Loss', 'Target', 'Qty', 'Position Value', 'R:R', 'Charges', 'Net Loss', 'Net Profit'],
      history.map((h) => [
        h.savedAt,
        h.symbol,
        h.direction,
        h.instrumentType,
        h.capital,
        h.riskPercent,
        h.entryPrice,
        h.stopLossPrice,
        h.targetPrice,
        h.recommendedQuantity,
        h.positionValue,
        `1:${h.riskRewardRatio.toFixed(2)}`,
        h.estimatedCharges,
        h.netLoss,
        h.netProfit,
      ])
    );
  };

  // Horizontal Entry / SL / Target scale for visual bar
  const priceScale = result
    ? (() => {
        const min = Math.min(result.stopLossPrice, result.entryPrice, result.targetPrice);
        const max = Math.max(result.stopLossPrice, result.entryPrice, result.targetPrice);
        const span = Math.max(max - min, 0.01);
        const pct = (p: number) => Math.max(0, Math.min(100, ((p - min) / span) * 100));
        return {
          slPct: pct(result.stopLossPrice),
          entryPct: pct(result.entryPrice),
          targetPct: pct(result.targetPrice),
        };
      })()
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Trader Intelligence · Risk Management"
        title="Position Sizing & Risk Calculator"
        description="Compute exact position size, risk-per-unit, reward-per-unit, capital exposure, R:R ratio, breakeven, and net profit/loss after brokerage charges."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCurrentCsv}
              disabled={!result}
              className="h-9 px-3 rounded-lg border border-[#E3EAE6] bg-white text-xs font-medium text-[#14213D] hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        }
      />

      <DataNoticeBar text="Zero-cost local calculator — all calculations run in your browser with zero external API charges. Saved history is stored locally in browser storage." />

      {statusNote && (
        <div
          role="status"
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E7F1EC] border border-[#C5DBD0] text-xs font-medium text-[#14213D]"
        >
          <CheckCircle2 className="w-4 h-4 text-[#0F5C45] shrink-0" />
          <span>{statusNote}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Input Form Panel */}
        <form
          onSubmit={handleCalculate}
          noValidate
          className="lg:col-span-5 bg-white border border-[#E3EAE6] rounded-xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <h2 className="text-base font-semibold text-[#14213D] flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#0F5C45]" />
              <span>Trade Parameters</span>
            </h2>
            <VerificationTag status="Estimated" dataType="Client Math" />
          </div>

          {/* Direction Toggle */}
          <fieldset className="space-y-1.5">
            <legend className="text-xs font-medium text-slate-600">Trade Direction</legend>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={form.direction === 'LONG'}
                onClick={() => updateField('direction', 'LONG' as TradeDirection)}
                className={`h-11 sm:h-10 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  form.direction === 'LONG'
                    ? 'bg-[#0F5C45] text-white border-[#0F5C45]'
                    : 'bg-[#F5F7F6] text-slate-700 border-[#E3EAE6] hover:bg-slate-100'
                }`}
              >
                <TrendingUp className="w-4 h-4" />
                <span>BUY / LONG</span>
              </button>
              <button
                type="button"
                aria-pressed={form.direction === 'SHORT'}
                onClick={() => updateField('direction', 'SHORT' as TradeDirection)}
                className={`h-11 sm:h-10 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  form.direction === 'SHORT'
                    ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                    : 'bg-[#F5F7F6] text-slate-700 border-[#E3EAE6] hover:bg-slate-100'
                }`}
              >
                <TrendingDown className="w-4 h-4" />
                <span>SELL / SHORT</span>
              </button>
            </div>
          </fieldset>

          {/* Symbol / Instrument / Exchange */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="sm:col-span-1">
              <label htmlFor="rc-symbol" className="text-slate-600 font-medium block mb-1">Symbol</label>
              <input
                id="rc-symbol"
                list="rc-symbol-list"
                type="text"
                value={form.symbol}
                onChange={(e) => updateField('symbol', e.target.value.toUpperCase())}
                placeholder="RELIANCE"
                className="w-full h-11 sm:h-10 px-3 font-mono uppercase bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg text-[#14213D]"
              />
              <datalist id="rc-symbol-list">
                {TRADER_INSTRUMENTS.map((i) => (
                  <option key={i.symbol} value={i.symbol} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="rc-instrument" className="text-slate-600 font-medium block mb-1">Instrument</label>
              <select
                id="rc-instrument"
                value={form.instrumentType}
                onChange={(e) => updateField('instrumentType', e.target.value as InstrumentType)}
                className="w-full h-11 sm:h-10 px-2.5 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg text-[#14213D]"
              >
                <option value="equity">Equity</option>
                <option value="futures">Futures (F&amp;O)</option>
                <option value="options">Options (F&amp;O)</option>
              </select>
            </div>

            <div>
              <label htmlFor="rc-exchange" className="text-slate-600 font-medium block mb-1">Exchange</label>
              <select
                id="rc-exchange"
                value={form.exchange}
                onChange={(e) => updateField('exchange', e.target.value as ExchangeCode)}
                className="w-full h-11 sm:h-10 px-2.5 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg text-[#14213D]"
              >
                <option value="NSE">NSE</option>
                <option value="BSE">BSE</option>
              </select>
            </div>
          </div>

          {form.instrumentType !== 'equity' && (
            <div className="text-xs">
              <label htmlFor="rc-lotsize" className="text-slate-600 font-medium block mb-1">
                Lot Size (units per contract)
              </label>
              <input
                id="rc-lotsize"
                type="text"
                inputMode="numeric"
                value={form.lotSize}
                onChange={(e) => updateField('lotSize', e.target.value)}
                placeholder="e.g. 75"
                className="w-full h-11 sm:h-10 px-3 font-mono tabular-nums bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg text-[#14213D]"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Auto-defaults for NIFTY 50 (75), BANKNIFTY (30), RELIANCE (500), LT (150). Adjust to match live exchange circulars.
              </span>
            </div>
          )}

          {/* Core Capital & Risk % */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label htmlFor="rc-capital" className="text-slate-600 font-medium block mb-1">
                Trading Capital (₹) *
              </label>
              <input
                id="rc-capital"
                type="text"
                inputMode="decimal"
                value={form.capital}
                onChange={(e) => updateField('capital', e.target.value)}
                placeholder="100000"
                aria-invalid={errors.some((err) => err.toLowerCase().includes('capital'))}
                className="w-full h-11 sm:h-10 px-3 font-mono tabular-nums bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg text-[#14213D]"
              />
            </div>

            <div>
              <label htmlFor="rc-riskpct" className="text-slate-600 font-medium block mb-1">
                Risk per Trade (%) *
              </label>
              <input
                id="rc-riskpct"
                type="text"
                inputMode="decimal"
                value={form.riskPercent}
                onChange={(e) => updateField('riskPercent', e.target.value)}
                placeholder="1"
                aria-invalid={errors.some((err) => err.toLowerCase().includes('risk percentage'))}
                className="w-full h-11 sm:h-10 px-3 font-mono tabular-nums bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg text-[#14213D]"
              />
            </div>
          </div>

          {/* Risk Presets */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-500 mr-1">Risk presets:</span>
            {RISK_PRESETS.map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => updateField('riskPercent', pct)}
                className={`h-8 px-2.5 rounded-md font-mono font-medium border cursor-pointer transition-colors ${
                  String(form.riskPercent).trim() === pct
                    ? 'bg-[#14213D] text-white border-[#14213D]'
                    : 'bg-white text-slate-700 border-[#E3EAE6] hover:bg-slate-50'
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>

          {/* Price Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label htmlFor="rc-entry" className="text-slate-600 font-medium block mb-1">Entry Price (₹) *</label>
              <input
                id="rc-entry"
                type="text"
                inputMode="decimal"
                value={form.entryPrice}
                onChange={(e) => updateField('entryPrice', e.target.value)}
                placeholder="500"
                className="w-full h-11 sm:h-10 px-3 font-mono tabular-nums bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg text-[#14213D]"
              />
            </div>
            <div>
              <label htmlFor="rc-sl" className="text-slate-600 font-medium block mb-1">Stop-Loss (₹) *</label>
              <input
                id="rc-sl"
                type="text"
                inputMode="decimal"
                value={form.stopLossPrice}
                onChange={(e) => updateField('stopLossPrice', e.target.value)}
                placeholder={form.direction === 'LONG' ? '490' : '510'}
                className="w-full h-11 sm:h-10 px-3 font-mono tabular-nums bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg text-[#14213D]"
              />
            </div>
            <div>
              <label htmlFor="rc-target" className="text-slate-600 font-medium block mb-1">Target Price (₹) *</label>
              <input
                id="rc-target"
                type="text"
                inputMode="decimal"
                value={form.targetPrice}
                onChange={(e) => updateField('targetPrice', e.target.value)}
                placeholder={form.direction === 'LONG' ? '530' : '470'}
                className="w-full h-11 sm:h-10 px-3 font-mono tabular-nums bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg text-[#14213D]"
              />
            </div>
          </div>

          {/* Target R:R Presets */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-500 mr-1">Set target by R:R:</span>
            {RR_PRESETS.map((rr) => (
              <button
                key={rr}
                type="button"
                onClick={() => handleApplyRrPreset(rr)}
                className="h-8 px-2.5 rounded-md font-mono font-medium border border-[#E3EAE6] bg-white text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors"
              >
                1:{rr}
              </button>
            ))}
          </div>

          {/* Quantity Mode */}
          <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-600 font-medium">Position Quantity Mode</span>
              <div className="inline-flex rounded-lg border border-[#E3EAE6] overflow-hidden">
                {([
                  ['auto', 'Auto (Risk-Based)'],
                  ['manual', 'Manual Qty'],
                ] as Array<[QuantityMode, string]>).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={form.quantityMode === mode}
                    onClick={() => updateField('quantityMode', mode)}
                    className={`h-8 px-2.5 font-medium cursor-pointer transition-colors ${
                      form.quantityMode === mode
                        ? 'bg-[#14213D] text-white'
                        : 'bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {form.quantityMode === 'manual' && (
              <div>
                <label htmlFor="rc-manual-qty" className="text-slate-600 font-medium block mb-1">
                  Manual Quantity (shares / units) *
                </label>
                <input
                  id="rc-manual-qty"
                  type="text"
                  inputMode="numeric"
                  value={form.manualQuantity}
                  onChange={(e) => updateField('manualQuantity', e.target.value)}
                  placeholder="e.g. 100"
                  className="w-full h-11 sm:h-10 px-3 font-mono tabular-nums bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg text-[#14213D]"
                />
              </div>
            )}
          </div>

          {/* Charges Input + Auto-Estimate */}
          <div className="space-y-1.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="rc-charges" className="text-slate-600 font-medium">
                Estimated Brokerage &amp; Charges (₹)
              </label>
              <button
                type="button"
                onClick={handleAutoEstimateCharges}
                className="text-[11px] font-medium text-[#0F5C45] hover:underline cursor-pointer"
              >
                Auto-Estimate Statutory Charges
              </button>
            </div>
            <input
              id="rc-charges"
              type="text"
              inputMode="decimal"
              value={form.estimatedCharges}
              onChange={(e) => updateField('estimatedCharges', e.target.value)}
              placeholder="20"
              className="w-full h-11 sm:h-10 px-3 font-mono tabular-nums bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg text-[#14213D]"
            />
          </div>

          {/* Primary Action Buttons */}
          <div className="pt-2 space-y-2.5">
            <button
              type="submit"
              disabled={isCalculating}
              className="w-full h-12 rounded-lg bg-[#0F5C45] hover:bg-[#0B4635] active:bg-[#1E40AF] text-white text-sm font-bold tracking-wide uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-70"
            >
              <Calculator className="w-4 h-4" />
              <span>{isCalculating ? 'Calculating…' : 'CALCULATE RISK'}</span>
            </button>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="h-10 px-3 rounded-lg border border-[#E3EAE6] bg-white hover:bg-slate-50 text-xs font-medium text-[#14213D] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="h-10 px-3 rounded-lg border border-[#E3EAE6] bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={!result}
                className="col-span-2 sm:col-span-1 h-10 px-3 rounded-lg border border-[#14213D] bg-[#14213D] hover:bg-[#0B4635] text-white text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>Save Plan</span>
              </button>
            </div>
          </div>
        </form>

        {/* Results Panel */}
        <section ref={resultsRef} className="lg:col-span-7 space-y-4 scroll-mt-20">
          {/* Blocking Validation Errors */}
          {errors.length > 0 && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-2"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[#B91C1C]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Please correct the following before calculating:</span>
              </div>
              <ul className="list-disc pl-5 space-y-1 text-xs text-red-900">
                {errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {!result && errors.length === 0 && (
            <div className="bg-white border border-[#E3EAE6] rounded-xl p-8 text-center space-y-2">
              <Calculator className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="text-sm font-semibold text-[#14213D]">Ready to calculate trade risk</div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Enter your trading capital, direction, entry, stop-loss, target, and risk percentage, then click <strong>CALCULATE RISK</strong>.
              </p>
            </div>
          )}

          {result && (
            <>
              {/* Non-blocking Risk Warnings */}
              {result.warnings.length > 0 && (
                <div
                  role="status"
                  className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#B45309]">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Risk Management Warnings</span>
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-amber-950">
                    {result.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Summary Header Strip */}
              <div className="bg-white border border-[#E3EAE6] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <span className="font-display text-base font-bold text-[#14213D]">{result.symbol}</span>
                  <span className="text-slate-500 font-mono">{result.exchange} · {result.instrumentType.toUpperCase()}</span>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      result.direction === 'LONG' ? 'text-[#0F5C45]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {result.direction === 'LONG' ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                    {result.direction === 'LONG' ? 'BUY / LONG' : 'SELL / SHORT'}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-500">
                  {hasUnsavedChanges ? 'Inputs modified — click CALCULATE RISK to update' : `Calculated ${result.calculatedAt}`}
                </div>
              </div>

              {/* Primary KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
                  <div className="text-xs text-slate-500">Recommended Qty</div>
                  <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#14213D]">
                    {result.recommendedQuantity.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {result.instrumentType === 'equity'
                      ? `Shares (${result.quantityMode})`
                      : `${result.lots} lot(s) × ${result.lotSize}`}
                  </div>
                </div>

                <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
                  <div className="text-xs text-slate-500">Risk : Reward Ratio</div>
                  <div
                    className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
                      result.riskRewardRatio >= 2
                        ? 'text-[#0F5C45]'
                        : result.riskRewardRatio >= 1.5
                          ? 'text-[#14213D]'
                          : 'text-[#B45309]'
                    }`}
                  >
                    1 : {result.riskRewardRatio.toFixed(2)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {result.riskRewardRatio >= 2
                      ? 'Favourable setup'
                      : result.riskRewardRatio >= 1.5
                        ? 'Moderate setup'
                        : 'Low R:R — review'}
                  </div>
                </div>

                <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
                  <div className="text-xs text-slate-500 flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5 text-[#B91C1C]" />
                    <span>Est. Net Loss</span>
                  </div>
                  <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#B91C1C]">
                    {formatInr(result.netLoss)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Gross {formatInr(result.grossLoss)} + fees</div>
                </div>

                <div className="bg-white border border-[#E3EAE6] rounded-xl p-4">
                  <div className="text-xs text-slate-500 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-[#0F5C45]" />
                    <span>Est. Net Profit</span>
                  </div>
                  <div
                    className={`mt-1 text-xl font-bold font-mono tabular-nums ${
                      result.netProfit >= 0 ? 'text-[#0F5C45]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {formatInr(result.netProfit)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Gross {formatInr(result.grossProfit)} − fees</div>
                </div>
              </div>

              {/* Price Level Visual Bar */}
              {priceScale && (
                <div className="bg-white border border-[#E3EAE6] rounded-xl p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#14213D]">Stop-Loss · Entry · Target Map</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      Breakeven: <strong className="text-[#14213D]">{formatInr(result.breakevenPrice)}</strong>
                    </span>
                  </div>
                  <div className="relative h-4 rounded-full bg-slate-100 border border-[#E3EAE6]">
                    {/* Loss zone */}
                    <div
                      className="absolute top-0 bottom-0 bg-red-200/80 rounded-l-full"
                      style={{
                        left: `${Math.min(priceScale.slPct, priceScale.entryPct)}%`,
                        width: `${Math.abs(priceScale.entryPct - priceScale.slPct)}%`,
                      }}
                    />
                    {/* Profit zone */}
                    <div
                      className="absolute top-0 bottom-0 bg-emerald-200/80 rounded-r-full"
                      style={{
                        left: `${Math.min(priceScale.entryPct, priceScale.targetPct)}%`,
                        width: `${Math.abs(priceScale.targetPct - priceScale.entryPct)}%`,
                      }}
                    />
                    <span
                      title={`Stop-Loss ${formatInr(result.stopLossPrice)}`}
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#B91C1C] border-2 border-white shadow"
                      style={{ left: `${priceScale.slPct}%` }}
                    />
                    <span
                      title={`Entry ${formatInr(result.entryPrice)}`}
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#0F5C45] border-2 border-white shadow"
                      style={{ left: `${priceScale.entryPct}%` }}
                    />
                    <span
                      title={`Target ${formatInr(result.targetPrice)}`}
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#0F5C45] border-2 border-white shadow"
                      style={{ left: `${priceScale.targetPct}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                    <div className="px-3 py-2 rounded-lg bg-red-50/70 border border-red-100">
                      <span className="font-sans text-[11px] text-[#B91C1C] font-semibold block">Stop-Loss (Risk)</span>
                      <span className="text-[#14213D] font-semibold">{formatInr(result.stopLossPrice)}</span>
                    </div>
                    <div className="px-3 py-2 rounded-lg bg-blue-50/70 border border-blue-100">
                      <span className="font-sans text-[11px] text-[#0F5C45] font-semibold block">Entry Price</span>
                      <span className="text-[#14213D] font-semibold">{formatInr(result.entryPrice)}</span>
                    </div>
                    <div className="px-3 py-2 rounded-lg bg-emerald-50/70 border border-emerald-100">
                      <span className="font-sans text-[11px] text-[#0F5C45] font-semibold block">Target (Reward)</span>
                      <span className="text-[#14213D] font-semibold">{formatInr(result.targetPrice)}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Detailed Metrics Table */}
              <div className="bg-white border border-[#E3EAE6] rounded-xl p-4 sm:p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#14213D]">Complete Calculation Breakdown</h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 divide-y sm:divide-y-0 text-xs">
                  {[
                    ['Risk Amount (Budget)', formatInr(result.riskAmount), `${result.riskPercent}% of ${formatInr(result.capital)}`],
                    ['Position Value', formatInr(result.positionValue), `${result.capitalExposurePct.toFixed(2)}% capital exposure`],
                    ['Risk per Share / Unit', formatInr(result.riskPerUnit), `${result.direction === 'LONG' ? 'Entry − SL' : 'SL − Entry'}`],
                    ['Reward per Share / Unit', formatInr(result.rewardPerUnit), `${result.direction === 'LONG' ? 'Target − Entry' : 'Entry − Target'}`],
                    ['Max Est. Gross Loss', formatInr(result.grossLoss), `${result.recommendedQuantity} × ${formatInr(result.riskPerUnit)}`],
                    ['Max Est. Gross Profit', formatInr(result.grossProfit), `${result.recommendedQuantity} × ${formatInr(result.rewardPerUnit)}`],
                    ['Est. Brokerage & Charges', formatInr(result.estimatedCharges), 'Included in net P&L'],
                    ['Breakeven Price', formatInr(result.breakevenPrice), 'Price covering charges'],
                  ].map(([label, val, sub]) => (
                    <div key={label} className="py-2.5 flex items-baseline justify-between gap-2 border-b border-slate-100">
                      <div>
                        <dt className="text-slate-600">{label}</dt>
                        <div className="text-[11px] text-slate-400">{sub}</div>
                      </div>
                      <dd className="font-mono tabular-nums font-semibold text-[#14213D] text-right whitespace-nowrap">
                        {val}
                      </dd>
                    </div>
                  ))}
                </dl>

                {chargeBreakdown && (
                  <div className="pt-3 border-t border-[#E3EAE6] space-y-1.5 text-xs">
                    <div className="font-semibold text-[#14213D]">Indicative Statutory Cost Breakdown</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono tabular-nums text-[11px] text-slate-600">
                      <div>Brokerage: <strong className="text-[#14213D]">{formatInr(chargeBreakdown.brokerage)}</strong></div>
                      <div>STT/CTT: <strong className="text-[#14213D]">{formatInr(chargeBreakdown.stt)}</strong></div>
                      <div>Exch Txn: <strong className="text-[#14213D]">{formatInr(chargeBreakdown.exchangeTxn)}</strong></div>
                      <div>SEBI Fee: <strong className="text-[#14213D]">{formatInr(chargeBreakdown.sebiFees)}</strong></div>
                      <div>Stamp Duty: <strong className="text-[#14213D]">{formatInr(chargeBreakdown.stampDuty)}</strong></div>
                      <div>GST (18%): <strong className="text-[#14213D]">{formatInr(chargeBreakdown.gst)}</strong></div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Saved Calculation History */}
      <section className="bg-white border border-[#E3EAE6] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-[#E3EAE6] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#14213D]">Saved Calculation History</h2>
            <p className="text-xs text-slate-500">Stored locally in your browser (up to {MAX_HISTORY} plans)</p>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={handleExportHistoryCsv}
              className="h-9 px-3 rounded-lg border border-[#E3EAE6] bg-white hover:bg-slate-50 text-xs font-medium text-[#14213D] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export All CSV</span>
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="p-6 text-xs text-slate-500 text-center">
            No saved calculations yet. Click <strong>Save Plan</strong> after calculating a trade to store it here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="sm:hidden px-4 py-1.5 text-[11px] text-slate-500 bg-slate-50 border-b border-slate-100">
              Swipe horizontally to view all columns →
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-[#E3EAE6] text-left text-slate-500 font-medium">
                  <th className="py-2.5 px-4 whitespace-nowrap">Saved</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Symbol / Side</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Entry / SL / Target</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Qty</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">R:R</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Net Loss / Profit</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE6]">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">{item.savedAt}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-semibold text-[#14213D]">{item.symbol}</span>{' '}
                      <span className={`font-medium ${item.direction === 'LONG' ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>
                        {item.direction === 'LONG' ? 'BUY' : 'SELL'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {item.entryPrice} / {item.stopLossPrice} / {item.targetPrice}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {item.recommendedQuantity.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      1:{item.riskRewardRatio.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="text-[#B91C1C]">−{formatInr(item.netLoss)}</span>
                      <span className="text-slate-300 mx-1">/</span>
                      <span className="text-[#0F5C45]">+{formatInr(item.netProfit)}</span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => handleLoadHistory(item)}
                        className="text-[#0F5C45] font-medium hover:underline cursor-pointer"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete saved plan for ${item.symbol}`}
                        onClick={() => handleDeleteHistory(item.id)}
                        className="text-slate-400 hover:text-[#B91C1C] cursor-pointer align-middle"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
