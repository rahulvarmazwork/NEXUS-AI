export type InstrumentType = 'equity' | 'futures' | 'options';
export type ExchangeCode = 'NSE' | 'BSE';
export type TradeDirection = 'LONG' | 'SHORT';
export type QuantityMode = 'auto' | 'manual';

export interface RiskCalculatorInput {
  symbol: string;
  instrumentType: InstrumentType;
  exchange: ExchangeCode;
  direction: TradeDirection;
  capital: string | number;
  entryPrice: string | number;
  stopLossPrice: string | number;
  targetPrice: string | number;
  riskPercent: string | number;
  quantityMode: QuantityMode;
  manualQuantity: string | number;
  lotSize: string | number;
  estimatedCharges: string | number;
}

export interface RiskCalculatorResult {
  symbol: string;
  instrumentType: InstrumentType;
  exchange: ExchangeCode;
  direction: TradeDirection;
  quantityMode: QuantityMode;
  capital: number;
  riskPercent: number;
  entryPrice: number;
  stopLossPrice: number;
  targetPrice: number;
  lotSize: number;
  riskAmount: number;
  riskPerUnit: number;
  rewardPerUnit: number;
  recommendedQuantity: number;
  lots: number;
  positionValue: number;
  grossLoss: number;
  grossProfit: number;
  riskRewardRatio: number;
  capitalExposurePct: number;
  estimatedCharges: number;
  netProfit: number;
  netLoss: number;
  breakevenPrice: number;
  calculatedAt: string;
  warnings: string[];
}

export interface RiskValidationOutcome {
  ok: boolean;
  errors: string[];
  result: RiskCalculatorResult | null;
}

export const DEFAULT_LOT_SIZES: Record<string, number> = {
  'NIFTY 50': 75,
  NIFTY: 75,
  BANKNIFTY: 30,
  RELIANCE: 500,
  LT: 150,
  POLYCAB: 125,
  KEC: 1000,
  SIEMENS: 150,
  TATASTEEL: 5500,
};

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function parseFinite(raw: string | number): number {
  if (typeof raw === 'number') return raw;
  const trimmed = raw.trim();
  if (trimmed === '') return NaN;
  return Number(trimmed);
}

/**
 * Pure, decimal-safe trading risk calculator matching standard institutional formulas.
 * Kept strictly separated from UI components so it can be unit-tested or reused server-side.
 */
export function calculateTradeRisk(input: RiskCalculatorInput): RiskValidationOutcome {
  const errors: string[] = [];
  const warnings: string[] = [];

  const capital = parseFinite(input.capital);
  const entry = parseFinite(input.entryPrice);
  const stopLoss = parseFinite(input.stopLossPrice);
  const target = parseFinite(input.targetPrice);
  const riskPct = parseFinite(input.riskPercent);
  const charges = String(input.estimatedCharges).trim() === '' ? 0 : parseFinite(input.estimatedCharges);
  const lotSizeRaw = input.instrumentType === 'equity' ? 1 : parseFinite(input.lotSize);
  const manualQtyRaw = parseFinite(input.manualQuantity);

  if (!Number.isFinite(capital) || capital <= 0) {
    errors.push('Trading capital must be a valid number greater than ₹0.');
  }
  if (!Number.isFinite(entry) || entry <= 0) {
    errors.push('Entry price must be a valid number greater than ₹0.');
  }
  if (!Number.isFinite(stopLoss) || stopLoss <= 0) {
    errors.push('Stop-loss price must be a valid number greater than ₹0.');
  }
  if (!Number.isFinite(target) || target <= 0) {
    errors.push('Target price must be a valid number greater than ₹0.');
  }
  if (!Number.isFinite(riskPct) || riskPct <= 0) {
    errors.push('Risk percentage must be greater than 0%.');
  } else if (riskPct > 100) {
    errors.push('Risk percentage cannot exceed 100% of trading capital.');
  }
  if (!Number.isFinite(charges) || charges < 0) {
    errors.push('Estimated brokerage and charges cannot be negative.');
  }

  const lotSize = input.instrumentType === 'equity' ? 1 : Math.floor(lotSizeRaw);
  if (input.instrumentType !== 'equity' && (!Number.isFinite(lotSizeRaw) || lotSize < 1)) {
    errors.push('Contract lot size for Futures/Options must be at least 1 unit.');
  }

  if (input.quantityMode === 'manual') {
    if (!Number.isFinite(manualQtyRaw) || manualQtyRaw <= 0 || !Number.isInteger(manualQtyRaw)) {
      errors.push('Manual quantity must be a positive whole number.');
    }
  }

  // Directional stop-loss and target side validation
  if (Number.isFinite(entry) && Number.isFinite(stopLoss) && entry > 0 && stopLoss > 0) {
    if (input.direction === 'LONG' && stopLoss >= entry) {
      errors.push('For a BUY / LONG trade, stop-loss must be below the entry price.');
    }
    if (input.direction === 'SHORT' && stopLoss <= entry) {
      errors.push('For a SELL / SHORT trade, stop-loss must be above the entry price.');
    }
  }

  if (Number.isFinite(entry) && Number.isFinite(target) && entry > 0 && target > 0) {
    if (input.direction === 'LONG' && target <= entry) {
      errors.push('For a BUY / LONG trade, target price must be above the entry price.');
    }
    if (input.direction === 'SHORT' && target >= entry) {
      errors.push('For a SELL / SHORT trade, target price must be below the entry price.');
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, result: null };
  }

  const riskAmount = round2((capital * riskPct) / 100);
  const riskPerUnit = round2(
    input.direction === 'LONG' ? entry - stopLoss : stopLoss - entry
  );
  const rewardPerUnit = round2(
    input.direction === 'LONG' ? target - entry : entry - target
  );

  if (riskPerUnit <= 0) {
    return { ok: false, errors: ['Risk per unit must be greater than zero.'], result: null };
  }

  let recommendedQuantity = 0;
  let lots = 0;

  if (input.quantityMode === 'manual') {
    recommendedQuantity = Math.max(0, Math.floor(manualQtyRaw));
    lots = lotSize > 0 ? round2(recommendedQuantity / lotSize) : 0;
    if (input.instrumentType !== 'equity' && recommendedQuantity % lotSize !== 0) {
      warnings.push(`Manual quantity (${recommendedQuantity}) is not an exact multiple of lot size (${lotSize}).`);
    }
  } else if (input.instrumentType === 'equity') {
    recommendedQuantity = Math.max(0, Math.floor(riskAmount / riskPerUnit));
    lots = recommendedQuantity;
  } else {
    const rawUnits = Math.floor(riskAmount / riskPerUnit);
    lots = Math.max(0, Math.floor(rawUnits / lotSize));
    recommendedQuantity = lots * lotSize;
  }

  const positionValue = round2(entry * recommendedQuantity);
  const grossLoss = round2(riskPerUnit * recommendedQuantity);
  const grossProfit = round2(rewardPerUnit * recommendedQuantity);
  const riskRewardRatio = round2(rewardPerUnit / riskPerUnit);
  const capitalExposurePct = round2((positionValue / capital) * 100);
  const netProfit = round2(grossProfit - charges);
  const netLoss = round2(grossLoss + charges);
  const breakevenDelta = recommendedQuantity > 0 ? charges / recommendedQuantity : 0;
  const breakevenPrice = round2(
    input.direction === 'LONG' ? entry + breakevenDelta : entry - breakevenDelta
  );

  // Actionable non-blocking risk warnings
  if (recommendedQuantity === 0) {
    warnings.push(
      input.instrumentType === 'equity'
        ? 'Calculated quantity is 0 shares because your risk amount is smaller than 1 share stop-loss risk.'
        : `Calculated quantity is 0 lots because your risk amount (${riskAmount}) is smaller than 1 lot risk (${round2(riskPerUnit * lotSize)}).`
    );
  }
  if (riskAmount > capital) {
    warnings.push('Risk amount exceeds your total trading capital.');
  }
  if (positionValue > capital) {
    warnings.push(`Position value exceeds 100% of capital (${capitalExposurePct.toFixed(1)}% exposure — leverage/margin required).`);
  }
  if (riskRewardRatio < 1.5) {
    warnings.push(`Unfavourable Risk-to-Reward ratio (1:${riskRewardRatio.toFixed(2)}). Many traders prefer at least 1:2.`);
  }
  if (charges > 0 && grossProfit > 0 && charges >= grossProfit) {
    warnings.push('Estimated brokerage and charges equal or exceed expected gross profit.');
  }
  if (riskPct > 3) {
    warnings.push(`High risk per trade (${riskPct}%). Professional risk management typically caps risk at 0.5%–2% per trade.`);
  }

  return {
    ok: true,
    errors: [],
    result: {
      symbol: (input.symbol || 'EQUITY').trim().toUpperCase(),
      instrumentType: input.instrumentType,
      exchange: input.exchange,
      direction: input.direction,
      quantityMode: input.quantityMode,
      capital: round2(capital),
      riskPercent: round2(riskPct),
      entryPrice: round2(entry),
      stopLossPrice: round2(stopLoss),
      targetPrice: round2(target),
      lotSize,
      riskAmount,
      riskPerUnit,
      rewardPerUnit,
      recommendedQuantity,
      lots,
      positionValue,
      grossLoss,
      grossProfit,
      riskRewardRatio,
      capitalExposurePct,
      estimatedCharges: round2(charges),
      netProfit,
      netLoss,
      breakevenPrice,
      calculatedAt: new Date().toLocaleTimeString('en-IN', { hour12: false }),
      warnings,
    },
  };
}
