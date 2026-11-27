import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import {
  MatrixCheckStatus,
  RagStatus,
  TicketPriority,
  TicketStatus,
} from '../../types';

export const RagBadge: React.FC<{ status: RagStatus; compact?: boolean }> = ({ status, compact = false }) => {
  const styles: Record<RagStatus, string> = {
    Green:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
    Amber:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
    Red: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300',
  };

  const labels: Record<RagStatus, string> = {
    Green: 'On Track',
    Amber: 'Attention',
    Red: 'At Risk',
  };

  const Icon = status === 'Green' ? ShieldCheck : status === 'Amber' ? AlertTriangle : ShieldAlert;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${styles[status]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{compact ? status : `${status} · ${labels[status]}`}</span>
    </span>
  );
};

export const TicketStatusBadge: React.FC<{ status: TicketStatus }> = ({ status }) => {
  const styles: Record<TicketStatus, string> = {
    Open: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',
    'In Progress':
      'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300',
    'Blocked / Pending External':
      'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300',
    'Field Verified':
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
    'Signed Off':
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
  };

  const shortLabel: Record<TicketStatus, string> = {
    Open: 'Open',
    'In Progress': 'In Progress',
    'Blocked / Pending External': 'Blocked (Ext)',
    'Field Verified': 'Field Verified',
    'Signed Off': 'Signed Off',
  };

  const Icon =
    status === 'Signed Off'
      ? CheckCircle2
      : status === 'Blocked / Pending External'
      ? ShieldAlert
      : status === 'Field Verified'
      ? ShieldCheck
      : status === 'In Progress'
      ? Wrench
      : Clock;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${styles[status]}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{shortLabel[status]}</span>
    </span>
  );
};

export const PriorityText: React.FC<{ priority: TicketPriority }> = ({ priority }) => {
  const colorMap: Record<TicketPriority, string> = {
    Critical: 'text-rose-600 dark:text-rose-400 font-semibold',
    High: 'text-amber-600 dark:text-amber-400 font-semibold',
    Medium: 'text-sky-600 dark:text-sky-400 font-medium',
    Low: 'text-slate-500 dark:text-slate-400 font-medium',
  };
  return <span className={`text-xs whitespace-nowrap ${colorMap[priority]}`}>{priority}</span>;
};

export const MatrixStatusButton: React.FC<{
  status: MatrixCheckStatus;
  onClick: () => void;
  itemName: string;
}> = ({ status, onClick, itemName }) => {
  const styles: Record<MatrixCheckStatus, string> = {
    Pending:
      'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
    'In Calibration':
      'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25',
    'Field Verified':
      'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/25',
    'MD Signed Off':
      'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Cycle status for ${itemName} (currently ${status})`}
      title="Tap to cycle commissioning status"
      className={`min-h-[38px] shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-sky-500 ${styles[status]}`}
    >
      {status}
    </button>
  );
};
