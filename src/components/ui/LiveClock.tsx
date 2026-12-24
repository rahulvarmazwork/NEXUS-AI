import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

interface LiveClockProps {
  /** Compact mode shows shorter date & time for headers and tight spaces */
  variant?: 'header' | 'sidebar' | 'preview';
  className?: string;
}

export function LiveClock({ variant = 'header', className = '' }: LiveClockProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const dateText = now.toLocaleDateString('en-IN', {
    weekday: variant === 'sidebar' ? 'short' : undefined,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const timeText = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const tzLabel = Intl.DateTimeFormat().resolvedOptions().timeZone;

  if (variant === 'preview') {
    return (
      <span
        title={`Local time (${tzLabel})`}
        className={`inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-white/85 whitespace-nowrap shrink-0 ${className}`}
      >
        <Clock className="w-3 h-3 text-[#F28C28] shrink-0" />
        <span>{dateText} · {timeText}</span>
      </span>
    );
  }

  if (variant === 'sidebar') {
    return (
      <div
        title={`Local time (${tzLabel})`}
        className={`font-mono text-[11px] tabular-nums text-white/80 leading-snug ${className}`}
      >
        <div className="flex items-center gap-1.5 text-white/90 font-medium">
          <Clock className="w-3 h-3 text-[#F28C28] shrink-0" />
          <span className="whitespace-nowrap">{timeText}</span>
        </div>
        <div className="text-[10px] text-white/60 mt-0.5 pl-[18px]">{dateText}</div>
      </div>
    );
  }

  return (
    <div
      title={`Live local time (${tzLabel})`}
      aria-label={`Current date and time: ${dateText} ${timeText}`}
      className={`hidden xl:flex items-center gap-1.5 px-3 h-9 rounded-xl bg-[#F5F7F6] border border-[#E3EAE6] font-mono text-[12px] tabular-nums text-[#172B25] whitespace-nowrap shrink-0 ${className}`}
    >
      <Clock className="w-3.5 h-3.5 text-[#0F5C45] shrink-0" />
      <span>{dateText}</span>
      <span aria-hidden="true" className="text-[#94A3B8]">·</span>
      <span className="font-semibold text-[#0F5C45]">{timeText}</span>
    </div>
  );
}
