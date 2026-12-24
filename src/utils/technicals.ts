export interface CandleBar {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export function calcSma(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = [];
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) {
      out.push(null);
      continue;
    }
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += values[j];
    out.push(Number((sum / period).toFixed(2)));
  }
  return out;
}

export function calcEma(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) sum += values[i];
  let prev = sum / period;
  out[period - 1] = Number(prev.toFixed(2));
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = Number(prev.toFixed(2));
  }
  return out;
}

export function calcVwap(candles: CandleBar[]): number[] {
  let cumPV = 0;
  let cumV = 0;
  return candles.map((c) => {
    const tp = (c.high + c.low + c.close) / 3;
    cumPV += tp * c.volume;
    cumV += c.volume;
    return Number((cumV > 0 ? cumPV / cumV : c.close).toFixed(2));
  });
}

export function calcBollinger(values: number[], period = 20, mult = 2): {
  middle: Array<number | null>;
  upper: Array<number | null>;
  lower: Array<number | null>;
} {
  const middle = calcSma(values, period);
  const upper: Array<number | null> = [];
  const lower: Array<number | null> = [];
  for (let i = 0; i < values.length; i++) {
    const m = middle[i];
    if (m === null) {
      upper.push(null);
      lower.push(null);
      continue;
    }
    let sq = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const d = values[j] - m;
      sq += d * d;
    }
    const std = Math.sqrt(sq / period);
    upper.push(Number((m + mult * std).toFixed(2)));
    lower.push(Number((m - mult * std).toFixed(2)));
  }
  return { middle, upper, lower };
}

export function calcRsi(values: number[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length <= period) return out;

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum -= diff;
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  out[period] = avgLoss === 0 ? 100 : Number((100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));

  for (let i = period + 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : Number((100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));
  }
  return out;
}

export function calcMacd(values: number[]): {
  macd: Array<number | null>;
  signal: Array<number | null>;
  histogram: Array<number | null>;
} {
  const ema12 = calcEma(values, 12);
  const ema26 = calcEma(values, 26);
  const macdRaw: Array<number | null> = values.map((_, i) => {
    if (ema12[i] === null || ema26[i] === null) return null;
    return Number((ema12[i]! - ema26[i]!).toFixed(2));
  });

  const nonNullIndices: number[] = [];
  const nonNullVals: number[] = [];
  macdRaw.forEach((v, i) => {
    if (v !== null) {
      nonNullIndices.push(i);
      nonNullVals.push(v);
    }
  });
  const sigVals = calcEma(nonNullVals, 9);
  const signal: Array<number | null> = new Array(values.length).fill(null);
  nonNullIndices.forEach((idx, k) => {
    signal[idx] = sigVals[k];
  });

  const histogram = values.map((_, i) => {
    if (macdRaw[i] === null || signal[i] === null) return null;
    return Number((macdRaw[i]! - signal[i]!).toFixed(2));
  });

  return { macd: macdRaw, signal, histogram };
}

export function calcSupportResistance(candles: CandleBar[]): {
  support1: number;
  support2: number;
  resistance1: number;
  resistance2: number;
  pivot: number;
} {
  const recent = candles.slice(-20);
  const high = Math.max(...recent.map((c) => c.high));
  const low = Math.min(...recent.map((c) => c.low));
  const close = recent[recent.length - 1]?.close || (high + low) / 2;
  const pivot = (high + low + close) / 3;
  return {
    pivot: Number(pivot.toFixed(2)),
    resistance1: Number((2 * pivot - low).toFixed(2)),
    support1: Number((2 * pivot - high).toFixed(2)),
    resistance2: Number((pivot + (high - low)).toFixed(2)),
    support2: Number((pivot - (high - low)).toFixed(2)),
  };
}

export function calcVolumeProfile(candles: CandleBar[], bins = 12): Array<{
  priceMid: number;
  low: number;
  high: number;
  volume: number;
  pct: number;
}> {
  if (candles.length === 0) return [];
  const minP = Math.min(...candles.map((c) => c.low));
  const maxP = Math.max(...candles.map((c) => c.high));
  const span = Math.max(maxP - minP, 1);
  const step = span / bins;

  const bucketVols = new Array(bins).fill(0);
  candles.forEach((c) => {
    const mid = (c.high + c.low + c.close) / 3;
    const idx = Math.min(bins - 1, Math.max(0, Math.floor((mid - minP) / step)));
    bucketVols[idx] += c.volume;
  });
  const maxVol = Math.max(...bucketVols, 1);

  return bucketVols.map((vol, i) => ({
    priceMid: Number((minP + (i + 0.5) * step).toFixed(2)),
    low: Number((minP + i * step).toFixed(2)),
    high: Number((minP + (i + 1) * step).toFixed(2)),
    volume: Math.round(vol),
    pct: Number(((vol / maxVol) * 100).toFixed(1)),
  }));
}

export type ChargeSegment = 'equity_intraday' | 'equity_delivery' | 'futures' | 'options';

export interface ChargeEstimate {
  turnover: number;
  brokerage: number;
  stt: number;
  exchangeTxn: number;
  sebiFees: number;
  stampDuty: number;
  gst: number;
  totalCharges: number;
  breakevenPoints: number;
}

/**
 * Indicative Indian brokerage & statutory charges estimator (clearly labelled Estimated).
 */
export function estimateIndianCharges(
  entryPrice: number,
  exitPrice: number,
  qty: number,
  segment: ChargeSegment
): ChargeEstimate {
  const buyVal = entryPrice * qty;
  const sellVal = exitPrice * qty;
  const turnover = buyVal + sellVal;

  if (qty <= 0 || turnover <= 0) {
    return {
      turnover: 0,
      brokerage: 0,
      stt: 0,
      exchangeTxn: 0,
      sebiFees: 0,
      stampDuty: 0,
      gst: 0,
      totalCharges: 0,
      breakevenPoints: 0,
    };
  }

  let brokerage = 0;
  let stt = 0;
  let exchangeTxn = 0;
  let stampDuty = 0;

  if (segment === 'equity_delivery') {
    brokerage = 0;
    stt = turnover * 0.001;
    exchangeTxn = turnover * 0.0000297;
    stampDuty = buyVal * 0.00015;
  } else if (segment === 'equity_intraday') {
    brokerage = Math.min(20, buyVal * 0.0003) + Math.min(20, sellVal * 0.0003);
    stt = sellVal * 0.00025;
    exchangeTxn = turnover * 0.0000297;
    stampDuty = buyVal * 0.00003;
  } else if (segment === 'futures') {
    brokerage = 40;
    stt = sellVal * 0.0002;
    exchangeTxn = turnover * 0.0000173;
    stampDuty = buyVal * 0.00002;
  } else {
    brokerage = 40;
    stt = sellVal * 0.001;
    exchangeTxn = turnover * 0.0003503;
    stampDuty = buyVal * 0.00003;
  }

  const sebiFees = turnover * 0.000001;
  const gst = (brokerage + exchangeTxn + sebiFees) * 0.18;
  const totalCharges = brokerage + stt + exchangeTxn + sebiFees + stampDuty + gst;

  return {
    turnover: Number(turnover.toFixed(2)),
    brokerage: Number(brokerage.toFixed(2)),
    stt: Number(stt.toFixed(2)),
    exchangeTxn: Number(exchangeTxn.toFixed(2)),
    sebiFees: Number(sebiFees.toFixed(2)),
    stampDuty: Number(stampDuty.toFixed(2)),
    gst: Number(gst.toFixed(2)),
    totalCharges: Number(totalCharges.toFixed(2)),
    breakevenPoints: Number((totalCharges / qty).toFixed(2)),
  };
}
