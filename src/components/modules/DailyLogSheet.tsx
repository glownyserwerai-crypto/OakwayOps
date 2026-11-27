import React, { useEffect, useState } from 'react';
import { CalendarDays, Clock, Plus } from 'lucide-react';
import {
  DAILY_LOG_CATEGORIES,
  DailyLogCategory,
  DEFAULT_FIELD_ENGINEER,
  SiteProject,
} from '../../types';
import { BottomSheet } from '../ui/BottomSheet';

interface DailyLogSheetProps {
  open: boolean;
  onClose: () => void;
  sites: SiteProject[];
  defaultSiteId: string;
  onCreateDailyLog: (input: {
    date: string;
    siteId: string;
    category: DailyLogCategory;
    hoursSpent?: number;
    summary: string;
    nextSteps?: string;
  }) => void;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const DailyLogSheet: React.FC<DailyLogSheetProps> = ({
  open,
  onClose,
  sites,
  defaultSiteId,
  onCreateDailyLog,
}) => {
  const resolvedSiteId =
    defaultSiteId !== 'all' && sites.some((s) => s.id === defaultSiteId)
      ? defaultSiteId
      : sites[0]?.id ?? '';

  const [date, setDate] = useState(getTodayIsoDate);
  const [siteId, setSiteId] = useState(resolvedSiteId);
  const [category, setCategory] = useState<DailyLogCategory>('Commissioning');
  const [hoursInput, setHoursInput] = useState('');
  const [summary, setSummary] = useState('');
  const [nextSteps, setNextSteps] = useState('');

  useEffect(() => {
    if (open) {
      setDate(getTodayIsoDate());
      setSiteId(resolvedSiteId);
      setCategory('Commissioning');
      setHoursInput('');
      setSummary('');
      setNextSteps('');
    }
  }, [open, resolvedSiteId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim() || !siteId) return;

    const parsedHours = hoursInput.trim() ? Number.parseFloat(hoursInput) : undefined;
    const validHours =
      parsedHours !== undefined && Number.isFinite(parsedHours) && parsedHours > 0
        ? parsedHours
        : undefined;

    onCreateDailyLog({
      date: date || getTodayIsoDate(),
      siteId,
      category,
      hoursSpent: validHours,
      summary: summary.trim(),
      nextSteps: nextSteps.trim() || undefined,
    });
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Log Daily Site Work"
      subtitle="Fast field journal entry · under 15 seconds"
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="daily-log-form"
            disabled={!summary.trim() || !siteId}
            className="flex min-h-[44px] flex-[2] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-sky-500 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Save Daily Log</span>
          </button>
        </div>
      }
    >
      <form id="daily-log-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
          <span>
            Logged By:{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {DEFAULT_FIELD_ENGINEER}
            </strong>
          </span>
          <span>Field Engineering Journal</span>
        </div>

        {/* Date & Hours Row */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="daily-log-date"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
              <span>Date *</span>
            </label>
            <input
              id="daily-log-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="daily-log-hours"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <span>Hours Spent</span>
            </label>
            <input
              id="daily-log-hours"
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0"
              max="24"
              value={hoursInput}
              onChange={(e) => setHoursInput(e.target.value)}
              placeholder="e.g. 8.5"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Site & Category Row */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="daily-log-site"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Site / Project *
            </label>
            <select
              id="daily-log-site"
              required
              value={siteId}
              onChange={(e) => setSiteId(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.shortName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="daily-log-category"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Work Category *
            </label>
            <select
              id="daily-log-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as DailyLogCategory)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {DAILY_LOG_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Summary */}
        <div>
          <label
            htmlFor="daily-log-summary"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Work Completed &amp; Key Outcome *
          </label>
          <textarea
            id="daily-log-summary"
            rows={4}
            required
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Record commissioning milestones, calibration results, site testing, documentation updates, or travel..."
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        {/* Optional Next Steps */}
        <div>
          <label
            htmlFor="daily-log-next-steps"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Planned Next Steps (Optional)
          </label>
          <input
            id="daily-log-next-steps"
            type="text"
            value={nextSteps}
            onChange={(e) => setNextSteps(e.target.value)}
            placeholder="e.g. Run 20-cycle endurance test on Aisle 3 tomorrow morning"
            className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>
      </form>
    </BottomSheet>
  );
};
