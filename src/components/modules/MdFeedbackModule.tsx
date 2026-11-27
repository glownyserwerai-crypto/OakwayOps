import React, { useRef, useState } from 'react';
import { Check, Copy, Download, Plus, Trash2 } from 'lucide-react';
import { FeedbackPriority, MdFeedbackNote } from '../../types';
import { formatFeedbackForMessaging, formatUkDateTime } from '../../utils/analytics';

interface MdFeedbackModuleProps {
  notes: MdFeedbackNote[];
  onAddNote: (input: Pick<MdFeedbackNote, 'module' | 'priority' | 'note'>) => void;
  onCycleStatus: (noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
}

const MODULES: MdFeedbackNote['module'][] = [
  'Pulse',
  'Tickets',
  'Matrix',
  'Reports',
  'Navigation / General',
];

const PRIORITIES: FeedbackPriority[] = ['Must Have', 'Should Have', 'Nice to Have'];

export const MdFeedbackModule: React.FC<MdFeedbackModuleProps> = ({
  notes,
  onAddNote,
  onCycleStatus,
  onDeleteNote,
}) => {
  const [moduleTag, setModuleTag] = useState<MdFeedbackNote['module']>('Tickets');
  const [priority, setPriority] = useState<FeedbackPriority>('Must Have');
  const [noteText, setNoteText] = useState('');
  const [copied, setCopied] = useState(false);
  const [fallbackPreview, setFallbackPreview] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    onAddNote({
      module: moduleTag,
      priority,
      note: noteText.trim(),
    });
    setNoteText('');
  };

  const handleCopyForMessaging = async () => {
    const formatted = formatFeedbackForMessaging(notes);
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      setFallbackPreview('');
      setTimeout(() => setCopied(false), 3000);
    } catch {
      setFallbackPreview(formatted);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(notes, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `oakway-opshub-md-feedback-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header & Export Actions */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-50 sm:text-lg">
              MD Blueprint &amp; Customisation Notes
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Alvin Clarke&apos;s Feedback Mode — log customisation wishes straight from mobile and share cleanly back to Kamil Kopec
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyForMessaging}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 active:scale-[0.99] sm:flex-none"
            >
              {copied ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
              <span className="whitespace-nowrap">
                {copied ? 'Copied for WhatsApp / Teams' : 'Copy for WhatsApp / Teams'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-nowrap">Export JSON</span>
            </button>
          </div>
        </div>

        {fallbackPreview && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
            <div className="mb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Ready to copy into WhatsApp or Teams:
            </div>
            <pre className="whitespace-pre-wrap font-mono text-xs text-slate-800 dark:text-slate-200">
              {fallbackPreview}
            </pre>
          </div>
        )}
      </section>

      {/* Rapid Mobile Capture Form */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
          Log Customisation Request
        </h2>

        <form onSubmit={handleSubmit} className="mt-3 space-y-3.5">
          <div>
            <label htmlFor="md-note-input" className="sr-only">
              Customisation note
            </label>
            <textarea
              ref={textareaRef}
              id="md-note-input"
              rows={3}
              required
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder='e.g. "Add shuttle serial number field", "Add daily site hours summary", "Change report header layout"...'
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="md-module-select" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Target Module
              </label>
              <select
                id="md-module-select"
                value={moduleTag}
                onChange={(e) => setModuleTag(e.target.value as MdFeedbackNote['module'])}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {MODULES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Priority
              </span>
              <div className="mt-1 grid grid-cols-3 gap-1.5">
                {PRIORITIES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    aria-pressed={priority === p}
                    className={`min-h-[44px] rounded-xl border px-2 text-xs font-semibold transition-colors ${
                      priority === p
                        ? 'border-sky-500 bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                        : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-800 active:scale-[0.99] dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 sm:w-auto"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Add Feedback Note</span>
          </button>
        </form>
      </section>

      {/* Logged Notes List */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
            Logged Blueprint Notes ({notes.length})
          </h2>
          {notes.length > 0 && (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Tap status to cycle
            </span>
          )}
        </div>

        {notes.length === 0 ? (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-7 text-center dark:border-slate-800 dark:bg-slate-950">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No MD feedback notes logged yet
            </p>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Capture field requests or layout customisations above. When ready, copy the formatted list straight into WhatsApp or Teams.
            </p>
            <button
              type="button"
              onClick={() => textareaRef.current?.focus()}
              className="mt-3.5 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Write First MD Note</span>
            </button>
          </div>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800/80">
            {notes.map((item) => {
              const statusStyle =
                item.status === 'Done'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : item.status === 'Planned'
                  ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-300'
                  : 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';

              const priorityColor =
                item.priority === 'Must Have'
                  ? 'text-rose-600 dark:text-rose-400 font-semibold'
                  : item.priority === 'Should Have'
                  ? 'text-amber-600 dark:text-amber-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400 font-medium';

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 py-3.5 first:pt-1 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className={priorityColor}>{item.priority}</span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {item.module}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                        {formatUkDateTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100">
                      {item.note}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onCycleStatus(item.id)}
                      aria-label={`Change status for note "${item.note.slice(0, 24)}" (currently ${item.status})`}
                      className={`min-h-[38px] rounded-lg border px-3 text-xs font-semibold transition-colors ${statusStyle}`}
                    >
                      {item.status}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(item.id)}
                      aria-label={`Delete note "${item.note.slice(0, 24)}"`}
                      className="flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-rose-300 hover:text-rose-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:border-rose-500/40 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
