import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FileText,
  FolderPlus,
  MessageSquarePlus,
  Plus,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import {
  AuditLogEntry,
  BlockerOwner,
  CommissioningItem,
  DailyLogEntry,
  RoleView,
  SiteProject,
  Ticket,
} from '../../types';
import {
  calculateBlockerAccountability,
  calculateDomainReadiness,
  calculateRagStatus,
  calculateReadiness,
  formatUkDateTime,
  getTicketAuditLogs,
  isActiveTicket,
  isExternalBlocker,
  sortAuditLogsNewestFirst,
} from '../../utils/analytics';
import { ReadinessRing } from '../ui/ReadinessRing';
import { PriorityText, RagBadge, TicketStatusBadge } from '../ui/StatusIndicators';
import { DailySiteLogView } from './DailySiteLogView';

export type PulseSubTab = 'overview' | 'daily-log';

interface ExecutivePulseProps {
  selectedSite: SiteProject | null;
  sites: SiteProject[];
  tickets: Ticket[];
  commissioningItems: CommissioningItem[];
  dailyLogs: DailyLogEntry[];
  auditLogs: AuditLogEntry[];
  roleView: RoleView;
  subTab: PulseSubTab;
  onChangeSubTab: (tab: PulseSubTab) => void;
  onSelectSite: (siteId: string) => void;
  onOpenCreateFirstSite: () => void;
  onOpenImportSettings: () => void;
  onOpenTicket: (ticketId: string) => void;
  onOpenQuickLog: () => void;
  onOpenNewDailyLog: () => void;
  onDeleteDailyLog: (logId: string) => void;
  onOpenReports: () => void;
  onOpenFeedback: () => void;
  onOpenTicketsFiltered: (chip: string, owner?: BlockerOwner | null) => void;
}

const OWNER_BAR_COLORS: Record<BlockerOwner, string> = {
  'Client / Site Access': 'bg-rose-500 dark:bg-rose-400',
  'Third-Party / Hardware Vendor': 'bg-amber-500 dark:bg-amber-400',
  'PLC / Automation Dev': 'bg-sky-500 dark:bg-sky-400',
  'Oakway Field Ops': 'bg-emerald-500 dark:bg-emerald-400',
};

export const ExecutivePulse: React.FC<ExecutivePulseProps> = ({
  selectedSite,
  sites,
  tickets,
  commissioningItems,
  dailyLogs,
  auditLogs,
  roleView,
  subTab,
  onChangeSubTab,
  onSelectSite,
  onOpenCreateFirstSite,
  onOpenImportSettings,
  onOpenTicket,
  onOpenQuickLog,
  onOpenNewDailyLog,
  onDeleteDailyLog,
  onOpenReports,
  onOpenFeedback,
  onOpenTicketsFiltered,
}) => {
  const scopedTickets = selectedSite
    ? tickets.filter((t) => t.siteId === selectedSite.id)
    : tickets;
  const scopedChecks = selectedSite
    ? commissioningItems.filter((c) => c.siteId === selectedSite.id)
    : commissioningItems;
  const scopedDailyLogs = selectedSite
    ? dailyLogs.filter((d) => d.siteId === selectedSite.id)
    : dailyLogs;
  const scopedAuditLogs = sortAuditLogsNewestFirst(
    selectedSite ? auditLogs.filter((a) => a.siteId === selectedSite.id) : auditLogs
  ).slice(0, 7);

  const readiness = calculateReadiness(scopedChecks);
  const rag = calculateRagStatus(readiness, scopedTickets, scopedChecks.length);
  const activeTickets = scopedTickets.filter(isActiveTicket);
  const externalBlockers = scopedTickets.filter(isExternalBlocker);
  const pushbackWatchlist = activeTickets.filter((t) => t.pushbackRisk);
  const signOffQueue = scopedTickets.filter((t) => t.status === 'Field Verified');
  const domainReadiness = calculateDomainReadiness(scopedChecks);
  const blockerBreakdown = calculateBlockerAccountability(scopedTickets);
  const totalActiveBlockerCount = blockerBreakdown.reduce((sum, b) => sum + b.count, 0);

  const siteNameById = new Map(sites.map((s) => [s.id, s.shortName]));

  const subTabSwitcher = (
    <div
      role="tablist"
      aria-label="Pulse view switcher"
      className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900 sm:inline-grid sm:w-auto sm:min-w-[280px]"
    >
      <button
        type="button"
        role="tab"
        aria-selected={subTab === 'overview'}
        onClick={() => onChangeSubTab('overview')}
        className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold transition-colors ${
          subTab === 'overview'
            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
        }`}
      >
        Overview
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={subTab === 'daily-log'}
        onClick={() => onChangeSubTab('daily-log')}
        className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors ${
          subTab === 'daily-log'
            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
        }`}
      >
        <span>Daily Log</span>
        {scopedDailyLogs.length > 0 && (
          <span className="font-mono text-[11px] tabular-nums opacity-75">
            ({scopedDailyLogs.length})
          </span>
        )}
      </button>
    </div>
  );

  if (subTab === 'daily-log') {
    return (
      <div className="space-y-4">
        {subTabSwitcher}
        <DailySiteLogView
          selectedSite={selectedSite}
          sites={sites}
          dailyLogs={dailyLogs}
          roleView={roleView}
          onOpenNewLog={onOpenNewDailyLog}
          onOpenCreateFirstSite={onOpenCreateFirstSite}
          onDeleteLog={onDeleteDailyLog}
        />
      </div>
    );
  }

  // Clean Production Empty State when zero sites exist
  if (sites.length === 0) {
    return (
      <div className="space-y-5">
        {subTabSwitcher}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <ReadinessRing percentage={0} rag="Green" size={92} strokeWidth={8} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                  Oakway Storage · Pointer Group
                </div>
                <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900 text-balance dark:text-slate-50 sm:text-xl">
                  Oakway OpsHub Ready for Live Data
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Operated exclusively by Kamil Kopec (Field Engineering) and Alvin Clarke (Managing Director). Create your first site workstream or import historical project logs.
                </p>
              </div>
            </div>

            {/* Safe 0 KPI Tiles */}
            <div className="grid grid-cols-3 gap-2 sm:w-auto sm:min-w-[300px]">
              <div className="flex min-h-[72px] flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950">
                <span className="text-[11px] font-medium leading-tight text-slate-500 dark:text-slate-400">
                  Active Tickets
                </span>
                <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                  0
                </span>
              </div>
              <div className="flex min-h-[72px] flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950">
                <span className="text-[11px] font-medium leading-tight text-slate-500 dark:text-slate-400">
                  External Blockers
                </span>
                <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                  0
                </span>
              </div>
              <div className="flex min-h-[72px] flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950">
                <span className="text-[11px] font-medium leading-tight text-slate-500 dark:text-slate-400">
                  Pushback Risks
                </span>
                <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                  0
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800 sm:flex sm:items-center">
            <button
              type="button"
              onClick={onOpenCreateFirstSite}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-sky-500 active:scale-[0.99]"
            >
              <FolderPlus className="h-4 w-4 shrink-0" />
              <span>Create First Site / Project</span>
            </button>
            <button
              type="button"
              onClick={onOpenImportSettings}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span>Import Workspace JSON</span>
            </button>
          </div>
        </section>

        {/* Zero-guarded Domain Readiness & Accountability Preview */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                Domain Readiness
              </h2>
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                0% overall
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {domainReadiness.map((item) => (
                <div key={item.domain}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {item.domain}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      0% (0/0)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" />
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                Blocker &amp; Accountability Ownership
              </h2>
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                0 open
              </span>
            </div>
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/80">
              {blockerBreakdown.map((item) => (
                <div key={item.owner} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-xs ${OWNER_BAR_COLORS[item.owner]}`} />
                    <span className="truncate text-xs font-medium text-slate-700 dark:text-slate-300">
                      {item.owner}
                    </span>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    0 · 0%
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {subTabSwitcher}

      {/* Top Hero Summary Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <ReadinessRing percentage={readiness} rag={rag.status} size={92} strokeWidth={8} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {externalBlockers.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => onOpenTicketsFiltered('Blocked')}
                    aria-label={`View ${externalBlockers.length} active external blockers`}
                    className="inline-flex items-center gap-1 rounded-full transition-opacity hover:opacity-85 active:scale-[0.98]"
                  >
                    <RagBadge status={rag.status} />
                  </button>
                ) : (
                  <RagBadge status={rag.status} />
                )}
                {selectedSite && (
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Target SAT:{' '}
                    <strong className="font-medium text-slate-700 dark:text-slate-200">
                      {selectedSite.targetHandover}
                    </strong>
                  </span>
                )}
              </div>
              <h1 className="mt-2 text-lg font-bold tracking-tight text-slate-900 text-balance dark:text-slate-50 sm:text-xl">
                {selectedSite ? selectedSite.name : 'All Sites Executive Rollup'}
              </h1>
              {externalBlockers.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onOpenTicketsFiltered('Blocked')}
                  className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1 text-left text-xs font-medium text-rose-700 transition-colors hover:bg-rose-100/80 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {rag.reason} — View blockers
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              ) : (
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {rag.reason}
                  {selectedSite
                    ? ` · Lead: ${selectedSite.leadEngineer}`
                    : ` · ${sites.length} programme${sites.length === 1 ? '' : 's'} tracked`}
                </p>
              )}
            </div>
          </div>

          {/* 3 Glanceable KPI Tiles */}
          <div className="grid grid-cols-3 gap-2 sm:w-auto sm:min-w-[300px]">
            <button
              type="button"
              onClick={() => onOpenTicketsFiltered('All')}
              className="flex min-h-[72px] flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-slate-700"
            >
              <span className="text-[11px] font-medium leading-tight text-slate-500 dark:text-slate-400">
                Active Tickets
              </span>
              <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                {activeTickets.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenTicketsFiltered('Blocked')}
              className="flex min-h-[72px] flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left transition-colors hover:border-amber-400/60 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-amber-500/40"
            >
              <span className="text-[11px] font-medium leading-tight text-slate-500 dark:text-slate-400">
                External Blockers
              </span>
              <span
                className={`font-mono text-2xl font-semibold tabular-nums ${
                  externalBlockers.length > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {externalBlockers.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenTicketsFiltered('Pushback Risk')}
              className="flex min-h-[72px] flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left transition-colors hover:border-rose-400/60 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-rose-500/40"
            >
              <span className="text-[11px] font-medium leading-tight text-slate-500 dark:text-slate-400">
                Pushback Risks
              </span>
              <span
                className={`font-mono text-2xl font-semibold tabular-nums ${
                  pushbackWatchlist.length > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {pushbackWatchlist.length}
              </span>
            </button>
          </div>
        </div>

        {/* 1-Tap Quick Action Strip (Role-Aware) */}
        <div className="mt-4 flex flex-col gap-2 border-t border-slate-200 pt-3.5 dark:border-slate-800 sm:flex-row sm:flex-wrap sm:items-center">
          {roleView === 'md' ? (
            <>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <button
                  type="button"
                  onClick={onOpenReports}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white transition-colors hover:bg-slate-800 active:scale-[0.99] dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 sm:px-4"
                >
                  <FileText className="h-4 w-4 shrink-0" />
                  <span className="truncate sm:whitespace-nowrap">Automation Report</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenFeedback}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 active:scale-[0.99] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800 sm:px-4"
                >
                  <MessageSquarePlus className="h-4 w-4 shrink-0" />
                  <span className="truncate sm:whitespace-nowrap">Log MD Note</span>
                </button>
              </div>
              {signOffQueue.length > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenTicketsFiltered('Sign-Off Queue')}
                  className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 sm:ml-auto sm:w-auto"
                >
                  <span className="flex items-center gap-1.5 whitespace-nowrap">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Sign-Off Queue (<span className="font-mono tabular-nums">{signOffQueue.length}</span> ready)
                    </span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              )}
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <button
                  type="button"
                  onClick={onOpenQuickLog}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-sky-500 active:scale-[0.99] sm:px-4"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span className="truncate sm:whitespace-nowrap">Quick Log Ticket</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenReports}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 active:scale-[0.99] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800 sm:px-4"
                >
                  <FileText className="h-4 w-4 shrink-0" />
                  <span className="truncate sm:whitespace-nowrap">Automation Report</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => onOpenTicketsFiltered('Blocked')}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 sm:ml-auto"
              >
                <ClipboardList className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">Blocked Queue</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Consolidated All-Sites Rollup Cards */}
      {!selectedSite && (
        <section aria-labelledby="portfolio-heading" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="portfolio-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Site Portfolio Status
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Tap a site to drill down
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {sites.map((site) => {
              const sChecks = commissioningItems.filter((c) => c.siteId === site.id);
              const sTickets = tickets.filter((t) => t.siteId === site.id);
              const sReadiness = calculateReadiness(sChecks);
              const sRag = calculateRagStatus(sReadiness, sTickets, sChecks.length);
              const sPushback = sTickets.filter((t) => isActiveTicket(t) && t.pushbackRisk).length;
              return (
                <button
                  key={site.id}
                  type="button"
                  onClick={() => onSelectSite(site.id)}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-sky-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-500/60"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {site.code} · {site.stage}
                      </span>
                      <RagBadge status={sRag.status} compact />
                    </div>
                    <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-50">
                      {site.shortName}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {site.location}
                    </p>
                  </div>
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Readiness</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {sReadiness}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          sRag.status === 'Red'
                            ? 'bg-rose-500'
                            : sRag.status === 'Amber'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${sReadiness}%` }}
                      />
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        <span className="font-mono tabular-nums">{sTickets.filter(isActiveTicket).length}</span> active
                      </span>
                      <span className={sPushback > 0 ? 'font-semibold text-rose-600 dark:text-rose-400' : ''}>
                        <span className="font-mono tabular-nums">{sPushback}</span> pushback risk
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Pushback Risk Watchlist */}
      <section aria-labelledby="pushback-heading" className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            <h2 id="pushback-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              Pushback Risk Watchlist
            </h2>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {pushbackWatchlist.length} active
          </span>
        </div>

        {pushbackWatchlist.length === 0 ? (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3.5 py-3 text-xs text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
            Zero active pushback risks flagged for this scope.
          </div>
        ) : (
          <div className="mt-3 space-y-2.5">
            {pushbackWatchlist.map((ticket) => {
              const entryCount = getTicketAuditLogs(auditLogs, ticket.id).length;
              return (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => onOpenTicket(ticket.id)}
                  className="flex w-full items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/40 p-3.5 text-left transition-colors hover:bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/5 dark:hover:bg-rose-500/10"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className="font-mono font-semibold text-rose-700 dark:text-rose-300">
                        {ticket.id}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Owner: {ticket.blockerOwner}
                      </span>
                      {!selectedSite && (
                        <>
                          <span className="text-slate-400" aria-hidden="true">·</span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {siteNameById.get(ticket.siteId)}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-50">
                      {ticket.title}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <TicketStatusBadge status={ticket.status} />
                      <PriorityText priority={ticket.priority} />
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        · {entryCount} audit entr{entryCount === 1 ? 'y' : 'ies'}
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 2-Column Grid: Domain Readiness + Blocker Accountability */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section
          aria-labelledby="domain-readiness-heading"
          className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="domain-readiness-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              Domain Readiness
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Weighted commissioning score
            </span>
          </div>

          <div className="mt-4 space-y-2">
            {domainReadiness.map((item) => {
              const barColor =
                item.totalCount === 0
                  ? 'bg-slate-300 dark:bg-slate-700'
                  : item.readiness >= 75
                  ? 'bg-emerald-500 dark:bg-emerald-400'
                  : item.readiness >= 40
                  ? 'bg-amber-500 dark:bg-amber-400'
                  : 'bg-rose-500 dark:bg-rose-400';

              return (
                <button
                  key={item.domain}
                  type="button"
                  onClick={() => onOpenTicketsFiltered(item.domain)}
                  className="-mx-2 block w-[calc(100%+1rem)] rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60 dark:active:bg-slate-800"
                >
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {item.domain}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <strong className="font-semibold text-slate-900 dark:text-slate-100">
                        {item.readiness}%
                      </strong>{' '}
                      ({item.completedCount}/{item.totalCount} verified)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${item.readiness}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section
          aria-labelledby="accountability-heading"
          className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 id="accountability-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                Blocker &amp; Accountability Ownership
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Tap any owner or red blocker to inspect active issues immediately
              </p>
            </div>
            {externalBlockers.length > 0 ? (
              <button
                type="button"
                onClick={() => onOpenTicketsFiltered('Blocked')}
                className="flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 font-mono text-xs font-semibold tabular-nums text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
              >
                <span>{externalBlockers.length} blocking</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            ) : (
              <span className="font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                {totalActiveBlockerCount} open
              </span>
            )}
          </div>

          <div
            className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
            role="img"
            aria-label="Proportional breakdown of active ticket ownership"
          >
            {blockerBreakdown.map((item) =>
              item.count > 0 ? (
                <div
                  key={item.owner}
                  className={`${OWNER_BAR_COLORS[item.owner]} transition-all duration-300`}
                  style={{ width: `${item.percentage}%` }}
                  title={`${item.owner}: ${item.count} (${item.percentage}%)`}
                />
              ) : null
            )}
          </div>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/80">
            {blockerBreakdown.map((item) => {
              const hasBlocked = item.blockedCount > 0;
              const isInteractive = item.count > 0;

              if (!isInteractive) {
                return (
                  <div
                    key={item.owner}
                    className="flex min-h-[44px] items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 opacity-65"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-xs ${OWNER_BAR_COLORS[item.owner]}`}
                        aria-hidden="true"
                      />
                      <span className="truncate text-xs font-medium text-slate-700 dark:text-slate-300">
                        {item.owner}
                      </span>
                    </div>
                    <div className="shrink-0 text-right font-mono text-xs tabular-nums">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">0</span>
                      <span className="ml-1.5 text-slate-400 dark:text-slate-500">0%</span>
                    </div>
                  </div>
                );
              }

              return (
                <button
                  key={item.owner}
                  type="button"
                  onClick={() =>
                    onOpenTicketsFiltered(hasBlocked ? 'Blocked' : 'All', item.owner)
                  }
                  aria-label={
                    hasBlocked
                      ? `View ${item.blockedCount} active blockers for ${item.owner}`
                      : `View ${item.count} open tickets for ${item.owner}`
                  }
                  className={`-mx-2 flex min-h-[50px] w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors active:scale-[0.99] ${
                    hasBlocked
                      ? 'bg-rose-50/60 hover:bg-rose-50 dark:bg-rose-500/8 dark:hover:bg-rose-500/15'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-xs ${OWNER_BAR_COLORS[item.owner]}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {item.owner}
                      </div>
                      {hasBlocked ? (
                        <div className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          <span>
                            {item.blockedCount} actively blocking progress · Tap to view
                          </span>
                        </div>
                      ) : (
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          Tap to inspect open items
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 font-mono text-xs tabular-nums">
                    <div className="text-right">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {item.count}
                      </span>
                      <span className="ml-1.5 text-slate-400 dark:text-slate-500">
                        {item.percentage}%
                      </span>
                    </div>
                    <ArrowRight
                      className={`h-4 w-4 shrink-0 ${
                        hasBlocked
                          ? 'text-rose-500 dark:text-rose-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Live Site Activity Feed (from chronological Audit Logs) */}
      <section
        aria-labelledby="activity-feed-heading"
        className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="activity-feed-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-50">
            Live Site Activity Feed
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Kamil Kopec &amp; Alvin Clarke audit timeline
          </span>
        </div>

        <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800/80">
          {scopedAuditLogs.length === 0 ? (
            <div className="flex flex-col items-start justify-between gap-3 py-4 sm:flex-row sm:items-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No audit events logged for this site yet.
              </p>
              <button
                type="button"
                onClick={onOpenQuickLog}
                className="min-h-[38px] rounded-lg bg-sky-600 px-3.5 text-xs font-semibold text-white hover:bg-sky-500"
              >
                + Log First Ticket
              </button>
            </div>
          ) : (
            scopedAuditLogs.map((event) => (
              <div key={event.id} className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-0">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {event.actor}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {event.actor === 'Alvin Clarke' ? 'Managing Director' : 'Field Engineering'}
                    </span>
                    {!selectedSite && event.siteId && (
                      <>
                        <span className="text-slate-400" aria-hidden="true">·</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {siteNameById.get(event.siteId)}
                        </span>
                      </>
                    )}
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      {formatUkDateTime(event.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {event.action}
                  </p>
                </div>
                {event.ticketId && (
                  <button
                    type="button"
                    onClick={() => onOpenTicket(event.ticketId!)}
                    className="min-h-[34px] shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-[11px] font-semibold text-sky-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-sky-400 dark:hover:bg-slate-800"
                  >
                    {event.ticketId}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
