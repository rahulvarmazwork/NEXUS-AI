import React, { useMemo, useState } from 'react';
import {
  calcBollinger,
  calcEma,
  calcMacd,
  calcRsi,
  calcSma,
  calcSupportResistance,
  calcVolumeProfile,
  calcVwap,
  type CandleBar,
} from '../../utils/technicals';
import { generateCandles, type Timeframe, type TraderInstrument } from '../../data/traderData';
import { formatInr } from '../../utils/formatters';

interface IndicatorFlags {
  ema9: boolean;
  ema20: boolean;
  ema50: boolean;
  ema200: boolean;
  sma20: boolean;
  vwap: boolean;
  bollinger: boolean;
  srLevels: boolean;
  volumeProfile: boolean;
  rsi: boolean;
  macd: boolean;
}

const TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1H', '1D', '1W'];

export function CandlestickChartView({
  instrument,
  compact = false,
  customCandles,
  customSourceLabel,
}: {
  instrument: TraderInstrument;
  compact?: boolean;
  customCandles?: CandleBar[];
  customSourceLabel?: string;
}) {
  const [timeframe, setTimeframe] = useState<Timeframe>('1D');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [flags, setFlags] = useState<IndicatorFlags>({
    ema9: false,
    ema20: true,
    ema50: false,
    ema200: false,
    sma20: false,
    vwap: true,
    bollinger: false,
    srLevels: true,
    volumeProfile: !compact,
    rsi: !compact,
    macd: false,
  });

  const candles = useMemo(
    () => (customCandles && customCandles.length >= 2 ? customCandles : generateCandles(instrument, timeframe, compact ? 48 : 72)),
    [customCandles, instrument, timeframe, compact]
  );

  const closes = useMemo(() => candles.map((c) => c.close), [candles]);
  const ema9 = useMemo(() => calcEma(closes, 9), [closes]);
  const ema20 = useMemo(() => calcEma(closes, 20), [closes]);
  const ema50 = useMemo(() => calcEma(closes, 50), [closes]);
  const ema200 = useMemo(() => calcEma(closes, 200), [closes]);
  const sma20 = useMemo(() => calcSma(closes, 20), [closes]);
  const vwap = useMemo(() => calcVwap(candles), [candles]);
  const bb = useMemo(() => calcBollinger(closes, 20, 2), [closes]);
  const rsi = useMemo(() => calcRsi(closes, 14), [closes]);
  const macd = useMemo(() => calcMacd(closes), [closes]);
  const sr = useMemo(() => calcSupportResistance(candles), [candles]);
  const volProfile = useMemo(() => calcVolumeProfile(candles, 12), [candles]);

  const width = 960;
  const mainH = compact ? 250 : 340;
  const padL = 16;
  const padR = flags.volumeProfile ? 115 : 74;
  const padT = 18;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = mainH - padT - padB;

  const { minP, maxP, maxVol } = useMemo(() => {
    let mn = Infinity;
    let mx = -Infinity;
    let mv = 1;
    candles.forEach((c) => {
      if (c.low < mn) mn = c.low;
      if (c.high > mx) mx = c.high;
      if (c.volume > mv) mv = c.volume;
    });
    if (flags.bollinger) {
      bb.upper.forEach((v) => { if (v !== null && v > mx) mx = v; });
      bb.lower.forEach((v) => { if (v !== null && v < mn) mn = v; });
    }
    if (flags.srLevels) {
      mx = Math.max(mx, sr.resistance1);
      mn = Math.min(mn, sr.support1);
    }
    const pad = (mx - mn) * 0.08 || 1;
    return { minP: mn - pad, maxP: mx + pad, maxVol: mv };
  }, [candles, flags.bollinger, flags.srLevels, bb, sr]);

  const xOf = (i: number) => padL + ((i + 0.5) / candles.length) * plotW;
  const yOf = (price: number) => padT + ((maxP - price) / Math.max(maxP - minP, 0.0001)) * plotH;
  const candleW = Math.max(3, Math.min(10, (plotW / candles.length) * 0.64));

  const buildPath = (series: Array<number | null>) => {
    let d = '';
    series.forEach((val, i) => {
      if (val === null) return;
      d += d ? ` L ${xOf(i).toFixed(1)} ${yOf(val).toFixed(1)}` : `M ${xOf(i).toFixed(1)} ${yOf(val).toFixed(1)}`;
    });
    return d;
  };

  const toggle = (key: keyof IndicatorFlags) =>
    setFlags((prev) => ({ ...prev, [key]: !prev[key] }));

  const activeIdx = hoverIdx !== null ? hoverIdx : candles.length - 1;
  const activeBar = candles[activeIdx];
  const lastRsi = rsi[activeIdx];
  const lastMacd = macd.macd[activeIdx];

  const yTicks = useMemo(() => {
    const arr: number[] = [];
    for (let i = 0; i <= 4; i++) {
      arr.push(minP + ((maxP - minP) * i) / 4);
    }
    return arr;
  }, [minP, maxP]);

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-100">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md cursor-pointer transition-colors ${
                timeframe === tf ? 'bg-white text-[#14213D] shadow-sm' : 'text-slate-600 hover:text-[#14213D]'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['ema9', 'EMA 9'],
            ['ema20', 'EMA 20'],
            ['ema50', 'EMA 50'],
            ['ema200', 'EMA 200'],
            ['sma20', 'SMA 20'],
            ['vwap', 'VWAP'],
            ['bollinger', 'BB (20,2)'],
            ['srLevels', 'S/R Levels'],
            ['volumeProfile', 'Vol Profile'],
            ['rsi', 'RSI 14'],
            ['macd', 'MACD'],
          ] as Array<[keyof IndicatorFlags, string]>).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => toggle(key)}
              className={`px-2 py-1 text-[11px] font-medium rounded-md border cursor-pointer whitespace-nowrap transition-colors ${
                flags[key]
                  ? 'bg-[#14213D] text-white border-[#14213D]'
                  : 'bg-white text-slate-600 border-[#E3EAE6] hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Crosshair Readout */}
      {activeBar && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-600 px-1">
          <span className="font-sans font-semibold text-[#14213D]">
            {customSourceLabel ? customSourceLabel : `${instrument.symbol} · ${timeframe}`}
          </span>
          <span>{activeBar.time}</span>
          <span>O <strong className="text-[#14213D]">{activeBar.open.toFixed(2)}</strong></span>
          <span>H <strong className="text-[#0F5C45]">{activeBar.high.toFixed(2)}</strong></span>
          <span>L <strong className="text-[#B91C1C]">{activeBar.low.toFixed(2)}</strong></span>
          <span>C <strong className={activeBar.close >= activeBar.open ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}>{activeBar.close.toFixed(2)}</strong></span>
          <span>Vol <strong className="text-[#14213D]">{(activeBar.volume / 1000).toFixed(0)}k</strong></span>
          {flags.ema20 && ema20[activeIdx] !== null && <span className="text-[#0F5C45]">EMA20 {ema20[activeIdx]}</span>}
          {flags.vwap && <span className="text-[#B45309]">VWAP {vwap[activeIdx]}</span>}
          {flags.rsi && lastRsi !== null && <span className="text-slate-700">RSI(14) {lastRsi}</span>}
          {flags.macd && lastMacd !== null && <span className="text-slate-700">MACD {lastMacd}</span>}
        </div>
      )}

      {/* Main Candlestick + Volume + Overlays SVG */}
      <div className="sm:hidden text-[11px] text-slate-500 px-1">
        Swipe chart horizontally to pan candles →
      </div>
      <div className="w-full overflow-x-auto bg-white border border-[#E3EAE6] rounded-lg p-2">
        <svg
          viewBox={`0 0 ${width} ${mainH}`}
          className="w-full min-w-[640px] h-auto select-none"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Horizontal grid + Y labels */}
          {yTicks.map((t, i) => {
            const y = yOf(t);
            return (
              <g key={i}>
                <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="#E3EAE6" strokeDasharray="3 3" />
                <text x={width - 6} y={y + 3.5} textAnchor="end" className="fill-slate-500 text-[10px] font-mono">
                  {t.toFixed(0)}
                </text>
              </g>
            );
          })}

          {/* Volume Profile right histogram */}
          {flags.volumeProfile &&
            volProfile.map((bin, i) => {
              const yTop = yOf(bin.high);
              const yBot = yOf(bin.low);
              const h = Math.max(2, yBot - yTop - 1);
              const w = (bin.pct / 100) * 44;
              return (
                <rect
                  key={i}
                  x={padL + plotW + 4}
                  y={yTop}
                  width={w}
                  height={h}
                  fill="#CBD5E1"
                  opacity={0.75}
                  rx={1}
                />
              );
            })}

          {/* Support & Resistance Lines */}
          {flags.srLevels && (
            <>
              <line x1={padL} y1={yOf(sr.resistance1)} x2={padL + plotW} y2={yOf(sr.resistance1)} stroke="#B91C1C" strokeDasharray="5 4" strokeWidth={1.1} />
              <text x={padL + 4} y={yOf(sr.resistance1) - 4} className="fill-[#B91C1C] text-[9.5px] font-mono">R1 {sr.resistance1}</text>
              <line x1={padL} y1={yOf(sr.support1)} x2={padL + plotW} y2={yOf(sr.support1)} stroke="#0F5C45" strokeDasharray="5 4" strokeWidth={1.1} />
              <text x={padL + 4} y={yOf(sr.support1) + 11} className="fill-[#0F5C45] text-[9.5px] font-mono">S1 {sr.support1}</text>
            </>
          )}

          {/* Bollinger Bands */}
          {flags.bollinger && (
            <>
              <path d={buildPath(bb.upper)} fill="none" stroke="#64748B" strokeWidth={1} strokeDasharray="2 2" />
              <path d={buildPath(bb.middle)} fill="none" stroke="#94A3B8" strokeWidth={1} />
              <path d={buildPath(bb.lower)} fill="none" stroke="#64748B" strokeWidth={1} strokeDasharray="2 2" />
            </>
          )}

          {/* Lower Volume Bars */}
          {candles.map((c, i) => {
            const x = xOf(i);
            const vh = (c.volume / maxVol) * (plotH * 0.22);
            const up = c.close >= c.open;
            return (
              <rect
                key={`v-${i}`}
                x={x - candleW / 2}
                y={padT + plotH - vh}
                width={candleW}
                height={vh}
                fill={up ? '#0F5C45' : '#B91C1C'}
                opacity={0.2}
              />
            );
          })}

          {/* Candles */}
          {candles.map((c, i) => {
            const x = xOf(i);
            const up = c.close >= c.open;
            const color = up ? '#0F5C45' : '#B91C1C';
            const yTop = yOf(Math.max(c.open, c.close));
            const yBot = yOf(Math.min(c.open, c.close));
            const bodyH = Math.max(1.5, yBot - yTop);

            return (
              <g
                key={i}
                onMouseEnter={() => setHoverIdx(i)}
                className="cursor-crosshair"
              >
                <rect x={x - plotW / candles.length / 2} y={padT} width={plotW / candles.length} height={plotH} fill="transparent" />
                <line x1={x} y1={yOf(c.high)} x2={x} y2={yOf(c.low)} stroke={color} strokeWidth={1.2} />
                <rect x={x - candleW / 2} y={yTop} width={candleW} height={bodyH} fill={color} rx={0.5} />
                {hoverIdx === i && (
                  <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#94A3B8" strokeDasharray="3 3" />
                )}
              </g>
            );
          })}

          {/* Moving Average Overlays */}
          {flags.ema9 && <path d={buildPath(ema9)} fill="none" stroke="#0EA5E9" strokeWidth={1.3} />}
          {flags.ema20 && <path d={buildPath(ema20)} fill="none" stroke="#0F5C45" strokeWidth={1.6} />}
          {flags.ema50 && <path d={buildPath(ema50)} fill="none" stroke="#7C3AED" strokeWidth={1.4} />}
          {flags.ema200 && <path d={buildPath(ema200)} fill="none" stroke="#14213D" strokeWidth={1.5} />}
          {flags.sma20 && <path d={buildPath(sma20)} fill="none" stroke="#64748B" strokeWidth={1.3} strokeDasharray="4 3" />}
          {flags.vwap && <path d={buildPath(vwap)} fill="none" stroke="#B45309" strokeWidth={1.5} />}

          {/* Sparse X Labels */}
          {candles.map((c, i) => {
            const step = Math.max(1, Math.floor(candles.length / 7));
            if (i % step !== 0 && i !== candles.length - 1) return null;
            return (
              <text key={`x-${i}`} x={xOf(i)} y={mainH - 7} textAnchor="middle" className="fill-slate-500 text-[9.5px] font-mono">
                {c.time}
              </text>
            );
          })}
        </svg>

        {/* Optional RSI(14) Oscillator */}
        {flags.rsi && (
          <div className="mt-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 px-1 mb-1">
              <span>RSI (14)</span>
              <span>70 Overbought / 30 Oversold · Current: {rsi[rsi.length - 1] ?? '—'}</span>
            </div>
            <svg viewBox={`0 0 ${width} 82`} className="w-full min-w-[640px] h-auto">
              <line x1={padL} y1={14} x2={padL + plotW} y2={14} stroke="#FCA5A5" strokeDasharray="3 3" />
              <line x1={padL} y1={41} x2={padL + plotW} y2={41} stroke="#E3EAE6" />
              <line x1={padL} y1={68} x2={padL + plotW} y2={68} stroke="#6EE7B7" strokeDasharray="3 3" />
              <path
                d={rsi
                  .map((v, i) => {
                    if (v === null) return null;
                    const y = 76 - (v / 100) * 68;
                    return `${xOf(i).toFixed(1)},${y.toFixed(1)}`;
                  })
                  .filter(Boolean)
                  .map((pt, idx) => (idx === 0 ? `M ${pt}` : `L ${pt}`))
                  .join(' ')}
                fill="none"
                stroke="#0F5C45"
                strokeWidth={1.5}
              />
              <text x={width - 6} y={17} textAnchor="end" className="fill-slate-400 text-[9px] font-mono">70</text>
              <text x={width - 6} y={71} textAnchor="end" className="fill-slate-400 text-[9px] font-mono">30</text>
            </svg>
          </div>
        )}

        {/* Optional MACD Oscillator */}
        {flags.macd && (
          <div className="mt-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 px-1 mb-1">
              <span>MACD (12, 26, 9)</span>
              <span>
                MACD: {macd.macd[macd.macd.length - 1] ?? '—'} · Signal: {macd.signal[macd.signal.length - 1] ?? '—'}
              </span>
            </div>
            <svg viewBox={`0 0 ${width} 84`} className="w-full min-w-[640px] h-auto">
              {(() => {
                const allVals = [...macd.macd, ...macd.signal, ...macd.histogram].filter((v): v is number => v !== null);
                const maxAbs = Math.max(...allVals.map((v) => Math.abs(v)), 1);
                const midY = 42;
                const yM = (v: number) => midY - (v / maxAbs) * 32;
                const pathFor = (arr: Array<number | null>) =>
                  arr
                    .map((v, i) => (v === null ? null : `${xOf(i).toFixed(1)},${yM(v).toFixed(1)}`))
                    .filter(Boolean)
                    .map((p, i) => (i === 0 ? `M ${p}` : `L ${p}`))
                    .join(' ');
                return (
                  <>
                    <line x1={padL} y1={midY} x2={padL + plotW} y2={midY} stroke="#CBD5E1" />
                    {macd.histogram.map((v, i) => {
                      if (v === null) return null;
                      const y = yM(v);
                      return (
                        <rect
                          key={i}
                          x={xOf(i) - 2}
                          y={Math.min(y, midY)}
                          width={4}
                          height={Math.max(1, Math.abs(y - midY))}
                          fill={v >= 0 ? '#0F5C45' : '#B91C1C'}
                          opacity={0.45}
                        />
                      );
                    })}
                    <path d={pathFor(macd.macd)} fill="none" stroke="#0F5C45" strokeWidth={1.4} />
                    <path d={pathFor(macd.signal)} fill="none" stroke="#B45309" strokeWidth={1.2} />
                  </>
                );
              })()}
            </svg>
          </div>
        )}
      </div>

      {/* Key Levels Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
        <div className="px-3 py-2 bg-slate-50 border border-[#E3EAE6] rounded-lg">
          <div className="text-slate-500">Support 2</div>
          <div className="font-mono tabular-nums font-medium text-[#0F5C45]">{formatInr(sr.support2)}</div>
        </div>
        <div className="px-3 py-2 bg-slate-50 border border-[#E3EAE6] rounded-lg">
          <div className="text-slate-500">Support 1</div>
          <div className="font-mono tabular-nums font-medium text-[#0F5C45]">{formatInr(sr.support1)}</div>
        </div>
        <div className="px-3 py-2 bg-slate-50 border border-[#E3EAE6] rounded-lg">
          <div className="text-slate-500">Pivot Point</div>
          <div className="font-mono tabular-nums font-medium text-[#14213D]">{formatInr(sr.pivot)}</div>
        </div>
        <div className="px-3 py-2 bg-slate-50 border border-[#E3EAE6] rounded-lg">
          <div className="text-slate-500">Resistance 1</div>
          <div className="font-mono tabular-nums font-medium text-[#B91C1C]">{formatInr(sr.resistance1)}</div>
        </div>
        <div className="px-3 py-2 bg-slate-50 border border-[#E3EAE6] rounded-lg col-span-2 sm:col-span-1">
          <div className="text-slate-500">Resistance 2</div>
          <div className="font-mono tabular-nums font-medium text-[#B91C1C]">{formatInr(sr.resistance2)}</div>
        </div>
      </div>
    </div>
  );
}
