import React from 'react';
import { ExternalLink, ShieldCheck, AlertTriangle, XCircle, Clock, TrendingUp, TrendingDown } from 'lucide-react';
import { labelize, statusColorClass } from '../../utils/formatters';
import { AnimatedNumber } from './MotionPrimitives';

export function PageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-5 border-b border-[#E3EAE6]">
      <div className="min-w-0">
        {kicker && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F5C45] mb-1.5">
            {kicker}
          </p>
        )}
        <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#14213D] leading-tight">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 text-sm text-[#64748B] max-w-3xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

export function StatusLabel({ status, showIcon = true }: { status: string; showIcon?: boolean }) {
  const s = status.toLowerCase();
  const color = statusColorClass(status);
  let Icon = Clock;
  if (['confirmed', 'verified', 'open', 'completed', 'approved', 'matched', 'active sample', 'configured (sample)', 'public open data', 'quoted'].includes(s)) {
    Icon = ShieldCheck;
  } else if (['delayed', 'rejected', 'cancelled', 'not_matched', 'suspended', 'closed', 'critical', 'commercial licence required'].includes(s)) {
    Icon = XCircle;
  } else if (['inferred', 'candidate', 'corrigendum', 'pending_review', 'needs_review', 'missing_evidence', 'manual_review', 'ongoing', 'evaluation', 'discovery', 'sent', 'verify terms', 'reviewing', 'preparing'].includes(s)) {
    Icon = AlertTriangle;
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${color}`}>
      {showIcon && <Icon className="w-3.5 h-3.5 shrink-0" />}
      <span>{labelize(status)}</span>
    </span>
  );
}

export function KpiMetric({
  label,
  value,
  meta,
  icon: Icon,
  accent = 'emerald',
  trend,
  valueFormatter,
  staggerIndex,
  onClick,
}: {
  label: string;
  value: string | number;
  meta: string;
  icon?: React.ComponentType<{ className?: string }>;
  accent?: 'emerald' | 'tangerine' | 'navy';
  trend?: { label: string; positive?: boolean };
  valueFormatter?: (val: number) => string;
  staggerIndex?: number;
  onClick?: () => void;
}) {
  const Comp = onClick ? 'button' : 'div';
  const iconWrap =
    accent === 'tangerine'
      ? 'bg-[#FFF3E6] text-[#DF7B1B]'
      : accent === 'navy'
        ? 'bg-[#EEF2F7] text-[#14213D]'
        : 'bg-[#E7F1EC] text-[#0F5C45]';

  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      style={typeof staggerIndex === 'number' ? ({ '--nx-i': staggerIndex } as React.CSSProperties) : undefined}
      className={`group text-left bg-white border border-[#E3EAE6] rounded-2xl p-5 shadow-[0_1px_2px_rgba(20,33,61,0.04)] nx-card ${
        typeof staggerIndex === 'number' ? 'nx-stagger-item' : ''
      } ${
        onClick ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28]' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="text-xs font-medium text-[#64748B] leading-snug">{label}</div>
        {Icon && (
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${iconWrap}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <div className="text-2xl sm:text-[26px] font-bold text-[#14213D] tabular-nums tracking-tight leading-none">
          {typeof value === 'number' ? (
            <AnimatedNumber value={value} formatter={valueFormatter} />
          ) : (
            value
          )}
        </div>
        {trend && (
          <span
            className={`inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums whitespace-nowrap shrink-0 nx-badge-pop ${
              trend.positive === false ? 'text-[#B91C1C]' : 'text-[#0F5C45]'
            }`}
          >
            {trend.positive === false ? <TrendingDown className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
            <span>{trend.label}</span>
          </span>
        )}
      </div>
      <div className="mt-2 text-xs text-[#64748B] leading-snug">{meta}</div>
    </Comp>
  );
}

export function ExternalPortalLink({
  href,
  label,
  className = '',
}: {
  href: string;
  label: string;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 text-sm font-medium text-[#0F5C45] hover:text-[#0B4635] hover:underline whitespace-nowrap shrink-0 transition-colors ${className}`}
    >
      <span>{label}</span>
      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
    </a>
  );
}

export function DataNoticeBar({ text }: { text: string }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-2.5 bg-[#E7F1EC]/70 border border-[#D4E4DC] rounded-xl text-xs text-[#172B25]">
      <span>{text}</span>
      <span className="font-mono text-[#64748B] shrink-0">Demo dataset · Not legal or investment advice</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="bg-white border border-[#E3EAE6] rounded-2xl p-10 text-center shadow-[0_1px_2px_rgba(20,33,61,0.04)]">
      <h3 className="text-base font-semibold text-[#14213D]">{title}</h3>
      <p className="mt-1.5 text-sm text-[#64748B] max-w-md mx-auto">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2 rounded-xl bg-[#0F5C45] text-white text-sm font-medium hover:bg-[#0B4635] nx-btn cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function VerificationTag({
  status,
  dataType,
}: {
  status: 'Verified' | 'Delayed' | 'Estimated' | 'Unverified';
  dataType?: string;
}) {
  const color =
    status === 'Verified'
      ? 'text-[#0F5C45]'
      : status === 'Delayed' || status === 'Estimated'
        ? 'text-[#C96B12]'
        : 'text-[#B91C1C]';

  const Icon = status === 'Verified' ? ShieldCheck : status === 'Unverified' ? XCircle : AlertTriangle;

  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap ${color}`}>
      <Icon className="w-3 h-3 shrink-0" />
      <span>{status}{dataType ? ` · ${dataType}` : ''}</span>
    </span>
  );
}
