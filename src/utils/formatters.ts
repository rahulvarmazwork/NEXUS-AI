export function formatCrore(val: number | null | undefined, decimals = 0): string {
  if (val === null || val === undefined || Number.isNaN(val)) return 'Not stated';
  return `₹${val.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} Cr`;
}

export function formatInr(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return 'Not stated';
  return `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function daysUntil(dateIso: string): number {
  const target = new Date(dateIso);
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function formatDateShort(dateIso: string): string {
  if (!dateIso) return '—';
  const d = new Date(dateIso);
  if (Number.isNaN(d.getTime())) return dateIso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function exportToCsv(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>) {
  const escape = (cell: string | number | null | undefined) => {
    const str = cell === null || cell === undefined ? '' : String(cell);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function statusColorClass(status: string): string {
  const s = status.toLowerCase();
  if (['confirmed', 'verified', 'open', 'completed', 'approved', 'matched', 'active sample', 'configured (sample)', 'public open data', 'quoted'].includes(s)) {
    return 'text-[#0F5C45]';
  }
  if (['inferred', 'candidate', 'corrigendum', 'pending_review', 'needs_review', 'warning', 'missing_evidence', 'manual_review', 'ongoing', 'evaluation', 'discovery', 'sent', 'verify terms', 'reviewing', 'preparing'].includes(s)) {
    return 'text-[#C96B12]';
  }
  if (['delayed', 'rejected', 'cancelled', 'not_matched', 'suspended', 'closed', 'critical', 'commercial licence required'].includes(s)) {
    return 'text-[#B91C1C]';
  }
  return 'text-[#64748B]';
}

export function labelize(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase());
}
