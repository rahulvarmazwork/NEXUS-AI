import React, { useRef, useState } from 'react';
import { Download, Upload, X } from 'lucide-react';
import { TRADER_INSTRUMENTS } from '../../data/traderData';
import type { CandleBar } from '../../utils/technicals';
import { formatInr } from '../../utils/formatters';
import { DataNoticeBar, ExternalPortalLink, PageHeader, VerificationTag } from '../../components/common/Primitives';
import { CandlestickChartView } from '../../components/charts/CandlestickChartView';

function parseOhlcvCsv(csvText: string): CandleBar[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 3) return [];

  const header = lines[0].toLowerCase().split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  const findCol = (names: string[]) => header.findIndex((h) => names.some((n) => h === n || h.includes(n)));

  const dateIdx = findCol(['date', 'time', 'timestamp']);
  const openIdx = findCol(['open']);
  const highIdx = findCol(['high']);
  const lowIdx = findCol(['low']);
  const closeIdx = findCol(['close', 'ltp']);
  const volIdx = findCol(['volume', 'qty', 'vol']);

  if (openIdx === -1 || highIdx === -1 || lowIdx === -1 || closeIdx === -1) {
    throw new Error('CSV must include Open, High, Low, and Close columns (Date and Volume recommended).');
  }

  const parsed: CandleBar[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const open = Number(cols[openIdx]);
    const high = Number(cols[highIdx]);
    const low = Number(cols[lowIdx]);
    const close = Number(cols[closeIdx]);
    if (!Number.isFinite(open) || !Number.isFinite(high) || !Number.isFinite(low) || !Number.isFinite(close)) {
      continue;
    }
    const rawVol = volIdx >= 0 ? Number(cols[volIdx]) : 0;
    parsed.push({
      time: dateIdx >= 0 && cols[dateIdx] ? cols[dateIdx].slice(0, 12) : `Bar ${i}`,
      open,
      high,
      low,
      close,
      volume: Number.isFinite(rawVol) && rawVol >= 0 ? rawVol : 0,
    });
  }
  return parsed.slice(-180);
}

export function TraderChartsPage({ initialSymbol }: { initialSymbol?: string }) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [symbol, setSymbol] = useState(
    initialSymbol && TRADER_INSTRUMENTS.some((i) => i.symbol === initialSymbol)
      ? initialSymbol
      : 'NIFTY 50'
  );
  const [csvBars, setCsvBars] = useState<CandleBar[] | null>(null);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);

  const inst = TRADER_INSTRUMENTS.find((i) => i.symbol === symbol) || TRADER_INSTRUMENTS[0];

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const bars = parseOhlcvCsv(String(reader.result || ''));
        if (bars.length < 5) {
          setCsvError('Please provide at least 5 valid OHLCV rows in your CSV.');
          return;
        }
        setCsvBars(bars);
        setCsvFileName(file.name);
      } catch (err) {
        setCsvError(err instanceof Error ? err.message : 'Unable to parse CSV file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadTemplate = () => {
    const content = [
      'Date,Open,High,Low,Close,Volume',
      '2026-12-15,1270.00,1282.50,1266.20,1278.40,1450200',
      '2026-12-16,1279.00,1289.10,1274.00,1285.60,1623000',
      '2026-12-17,1286.00,1294.40,1279.80,1282.10,1289400',
      '2026-12-18,1283.00,1298.00,1280.50,1295.30,1811200',
      '2026-12-19,1296.00,1305.20,1290.00,1301.80,1945000',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nexus-ohlcv-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const lastCsvBar = csvBars && csvBars.length ? csvBars[csvBars.length - 1] : null;
  const displayPrice = lastCsvBar ? lastCsvBar.close : inst.ltp;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Trader Intelligence · Zero-Cost Local Technical Analysis"
        title="Candlestick Charts & Indicators"
        description="Import any legally permitted historical OHLCV CSV (Date, Open, High, Low, Close, Volume) or inspect sample bars with locally computed RSI(14), MACD, EMA, SMA, VWAP, Bollinger Bands, S/R, and Volume Profile."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select symbol"
              value={symbol}
              onChange={(e) => {
                setSymbol(e.target.value);
                setCsvBars(null);
                setCsvFileName(null);
              }}
              className="h-9 px-3 text-xs font-semibold bg-white border border-[#E3EAE6] rounded-lg cursor-pointer"
            >
              {TRADER_INSTRUMENTS.map((i) => (
                <option key={i.symbol} value={i.symbol}>
                  {i.symbol} — {i.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg bg-[#0F5C45] text-white text-xs font-medium hover:bg-[#0B4635] cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import CSV</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg border border-[#E3EAE6] bg-white text-[#14213D] text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Template</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvUpload}
              className="hidden"
            />
            <ExternalPortalLink href={inst.sourceUrl} label="NSE Reference" className="text-xs" />
          </div>
        }
      />

      <DataNoticeBar
        text={
          csvBars
            ? `Showing locally imported historical CSV "${csvFileName}" (${csvBars.length} bars). All indicators are calculated offline in your browser — zero paid data feeds called.`
            : 'Real-time NSE/BSE exchange feeds require a paid commercial licence and are disabled (₹0 mode). Upload a historical CSV above or test indicators on clearly labelled sample EOD bars.'
        }
      />

      {csvError && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
          {csvError}
        </div>
      )}

      <div className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="text-lg font-semibold text-[#14213D]">
              {csvFileName ? `Imported: ${csvFileName}` : inst.name}
            </span>
            <span className="text-xl font-semibold font-mono tabular-nums text-[#14213D]">{formatInr(displayPrice)}</span>
            {!csvBars && (
              <span className={`text-xs font-mono tabular-nums font-medium ${inst.changePct >= 0 ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>
                {inst.changePct >= 0 ? '+' : ''}{inst.changePct}%
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            {csvBars ? (
              <>
                <VerificationTag status="Verified" dataType="User CSV" />
                <button
                  type="button"
                  onClick={() => {
                    setCsvBars(null);
                    setCsvFileName(null);
                  }}
                  className="inline-flex items-center gap-1 text-[#B91C1C] hover:underline cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear CSV</span>
                </button>
              </>
            ) : (
              <>
                <VerificationTag status={inst.verification} dataType={inst.feedType} />
                <span className="font-mono tabular-nums">{inst.lastUpdated}</span>
              </>
            )}
          </div>
        </div>

        <CandlestickChartView
          instrument={inst}
          customCandles={csvBars || undefined}
          customSourceLabel={csvFileName ? `CSV · ${csvFileName}` : undefined}
        />
      </div>
    </div>
  );
}
