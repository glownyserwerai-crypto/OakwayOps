import React from 'react';
import {
  ArrowRight,
  BookOpenText,
  CalendarDays,
  Clock,
  FolderPlus,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  DailyLogCategory,
  DailyLogEntry,
  RoleView,
  SiteProject,
} from '../../types';
import { formatIsoDateUk, groupDailyLogsByDate } from '../../utils/analytics';

interface DailySiteLogViewProps {
  selectedSite: SiteProject | null;
  sites: SiteProject[];
  dailyLogs: DailyLogEntry[];
  roleView: RoleView;
  onOpenNewLog: () => void;
  onOpenCreateFirstSite: () => void;
  onDeleteLog: (logId: string) => void;
}

const CATEGORY_STYLES: Record<DailyLogCategory, string> = {
  Commissioning:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
  'Calibration & Testing':
    'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300',
  'Documentation & R&D':
    'border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300',
  'Fault Finding':
    'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300',
  'Site Coordination':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
  'Logistics & Travel':
    'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export const DailySiteLogView: React.FC<DailySiteLogViewProps> = ({
  selectedSite,
  sites,
  dailyLogs,
  roleView,
  onOpenNewLog,
  onOpenCreateFirstSite,
  onDeleteLog,
}) => {
  const scopedLogs = selectedSite
    ? dailyLogs.filter((entry) => entry.siteId === selectedSite.id)
    : dailyLogs;

  const groupedByDate = groupDailyLogsByDate(scopedLogs, 'desc');
  const totalLoggedHours = Math.round(
    scopedLogs.reduce(
      (sum, item) =>
        sum +
        (typeof item.hoursSpent === 'number' && Number.isFinite(item.hoursSpent)
          ? item.hoursSpent
          : 0),
      0
    ) * 10
  ) / 10;

  const siteNameById = new Map(sites.map((s) => [s.id, s.shortName]));

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Daily Site Log
            </h2>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {scopedLogs.length} entr{scopedLogs.length === 1 ? 'y' : 'ies'}
              {totalLoggedHours > 0 ? ` · ${totalLoggedHours}h` : ''}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Chronological field engineering work journal for{' '}
            {selectedSite ? selectedSite.shortName : 'all active sites'}
          </p>
        </div>

        <button
          type="button"
          onClick={sites.length === 0 ? onOpenCreateFirstSite : onOpenNewLog}
          className="flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-sky-500 active:scale-[0.99]"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">Log Day</span>
        </button>
      </section>

      {/* Empty State */}
      {scopedLogs.length === 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
            <BookOpenText className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-slate-50">
            No daily site logs recorded yet
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {sites.length === 0
              ? 'Create your first site workstream to start recording daily commissioning, calibration, R&D, and site travel notes.'
              : 'Record daily commissioning progress, calibration runs, fault finding, and site coordination without creating unnecessary tickets.'}
          </p>
          <div className="mt-5 flex justify-center">
            {sites.length === 0 ? (
              <button
                type="button"
                onClick={onOpenCreateFirstSite}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-sky-500"
              >
                <FolderPlus className="h-4 w-4 shrink-0" />
                <span>Create First Site / Project</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenNewLog}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-sky-500"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>Add First Log Entry</span>
              </button>
            )}
          </div>
        </section>
      ) : (
        /* Chronological Date-Grouped Timeline */
        <div className="space-y-4">
          {groupedByDate.map((group) => (
            <section
              key={group.date}
              aria-label={`Site logs for ${formatIsoDateUk(group.date)}`}
              className="space-y-2.5"
            >
              {/* Date Group Header */}
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  <h3 className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {formatIsoDateUk(group.date)}
                  </h3>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  <span>
                    {group.entries.length} log{group.entries.length === 1 ? '' : 's'}
                  </span>
                  {group.totalHours > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {group.totalHours}h total
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Cards for Date */}
              <div className="space-y-2.5">
                {group.entries.map((entry) => (
                  <article
                    key={entry.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-400">
                          {entry.id}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${CATEGORY_STYLES[entry.category]}`}
                        >
                          {entry.category}
                        </span>
                        {!selectedSite && (
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            {siteNameById.get(entry.siteId) ?? 'Site'}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {typeof entry.hoursSpent === 'number' && entry.hoursSpent > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
                            <Clock className="h-3 w-3 text-slate-400" />
                            <span>{entry.hoursSpent}h</span>
                          </span>
                        )}
                        {roleView === 'ops' && (
                          <button
                            type="button"
                            onClick={() => onDeleteLog(entry.id)}
                            aria-label={`Delete daily log ${entry.id}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-2.5 text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                      {entry.summary}
                    </p>

                    {entry.nextSteps && (
                      <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                        <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            Next steps:{' '}
                          </span>
                          <span>{entry.nextSteps}</span>
                        </div>
                      </div>
                    )}

                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Logged by {entry.loggedBy}</span>
                      <span className="font-mono tabular-nums">{entry.date}</span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
