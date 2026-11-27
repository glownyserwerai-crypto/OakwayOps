import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  BLOCKER_OWNERS,
  BlockerOwner,
  DEFAULT_FIELD_ENGINEER,
  ENGINEERING_DOMAINS,
  EngineeringDomain,
  MANAGING_DIRECTOR,
  SYSTEM_ACTORS,
  SiteProject,
  SystemActor,
  TicketPriority,
  TicketStatus,
} from '../../types';
import { BottomSheet } from '../ui/BottomSheet';

interface QuickLogTicketSheetProps {
  open: boolean;
  onClose: () => void;
  sites: SiteProject[];
  defaultSiteId: string;
  onCreateTicket: (input: {
    siteId: string;
    title: string;
    domain: EngineeringDomain;
    priority: TicketPriority;
    status: TicketStatus;
    blockerOwner: BlockerOwner;
    assignee: SystemActor;
    loggedBy: SystemActor;
    externalReference: string;
    pushbackRisk: boolean;
    clientVisible: boolean;
    clientSummary: string;
    internalNotes: string;
    description: string;
  }) => void;
}

const PRIORITIES: TicketPriority[] = ['Critical', 'High', 'Medium', 'Low'];
const INITIAL_STATUSES: TicketStatus[] = ['Open', 'In Progress', 'Blocked / Pending External'];

export const QuickLogTicketSheet: React.FC<QuickLogTicketSheetProps> = ({
  open,
  onClose,
  sites,
  defaultSiteId,
  onCreateTicket,
}) => {
  const [siteId, setSiteId] = useState(defaultSiteId);
  const [title, setTitle] = useState('');
  const [domain, setDomain] = useState<EngineeringDomain>('PLC / CODESYS');
  const [priority, setPriority] = useState<TicketPriority>('High');
  const [status, setStatus] = useState<TicketStatus>('Open');
  const [blockerOwner, setBlockerOwner] = useState<BlockerOwner>('Oakway Field Ops');
  const [assignee, setAssignee] = useState<SystemActor>(DEFAULT_FIELD_ENGINEER);
  const [clientVisible, setClientVisible] = useState(true);
  const [clientSummary, setClientSummary] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [externalReference, setExternalReference] = useState('');
  const [pushbackRisk, setPushbackRisk] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setSiteId(defaultSiteId === 'all' ? sites[0]?.id ?? '' : defaultSiteId);
      setError('');
    }
  }, [open, defaultSiteId, sites]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sites.length === 0) {
      setError('Create a site or project first before logging a ticket.');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a short issue title.');
      return;
    }
    const cleanClientSummary = clientSummary.trim();
    onCreateTicket({
      siteId: siteId || sites[0]?.id || '',
      title: title.trim(),
      domain,
      priority,
      status,
      blockerOwner,
      assignee,
      loggedBy: DEFAULT_FIELD_ENGINEER,
      externalReference: externalReference.trim(),
      pushbackRisk,
      clientVisible,
      clientSummary: cleanClientSummary,
      internalNotes: internalNotes.trim(),
      description: cleanClientSummary || 'Logged directly from field engineering.',
    });
    setTitle('');
    setClientVisible(true);
    setClientSummary('');
    setInternalNotes('');
    setExternalReference('');
    setPushbackRisk(false);
    setStatus('Open');
    setPriority('High');
    setAssignee(DEFAULT_FIELD_ENGINEER);
    setError('');
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Quick Log Ticket"
      subtitle={`Logged By: ${DEFAULT_FIELD_ENGINEER} · Review / Sign-Off: ${MANAGING_DIRECTOR}`}
      footer={
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="quick-log-ticket-form"
            disabled={sites.length === 0}
            className="min-h-[44px] flex-[1.6] rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-500 active:scale-[0.99] disabled:opacity-50"
          >
            Log Ticket
          </button>
        </div>
      }
    >
      <form id="quick-log-ticket-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="ql-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Issue Title *
          </label>
          <input
            id="ql-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Shuttle encoder drift check or WCS mission timeout"
            className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="ql-site" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Site / Programme
            </label>
            <select
              id="ql-site"
              value={siteId}
              onChange={(e) => setSiteId(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortName} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ql-domain" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Domain
            </label>
            <select
              id="ql-domain"
              value={domain}
              onChange={(e) => setDomain(e.target.value as EngineeringDomain)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {ENGINEERING_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Fast Priority Tap Row */}
        <div>
          <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Priority
          </span>
          <div className="mt-1.5 grid grid-cols-4 gap-1.5">
            {PRIORITIES.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                aria-pressed={priority === p}
                className={`min-h-[40px] rounded-xl border text-xs font-semibold transition-colors ${
                  priority === p
                    ? 'border-sky-500 bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                    : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="ql-status" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Initial Status
            </label>
            <select
              id="ql-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TicketStatus)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {INITIAL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ql-owner" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Blocker Owner
            </label>
            <select
              id="ql-owner"
              value={blockerOwner}
              onChange={(e) => setBlockerOwner(e.target.value as BlockerOwner)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {BLOCKER_OWNERS.map((owner) => (
                <option key={owner} value={owner}>
                  {owner}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ql-assignee" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Owner / Assignee
            </label>
            <select
              id="ql-assignee"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value as SystemActor)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {SYSTEM_ACTORS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Layer 1: Client-Facing Summary */}
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-500/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Client-Facing Documentation</span>
            </div>
            <button
              type="button"
              onClick={() => setClientVisible((prev) => !prev)}
              aria-pressed={clientVisible}
              className={`flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                clientVisible
                  ? 'border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-200'
                  : 'border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
              }`}
            >
              {clientVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span>{clientVisible ? 'Visible in Client Reports' : 'Hidden from Client Reports'}</span>
            </button>
          </div>

          <div>
            <label htmlFor="ql-client-summary" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Client-Facing Summary (External Safe)
            </label>
            <textarea
              id="ql-client-summary"
              rows={3}
              value={clientSummary}
              onChange={(e) => setClientSummary(e.target.value)}
              placeholder="Clean, external-ready description of the issue and commissioning work completed..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Layer 2: Internal Oakway Only */}
        <div className="space-y-3 rounded-xl border border-amber-300/70 bg-amber-50/50 p-3.5 dark:border-amber-500/30 dark:bg-amber-500/5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-300">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>Internal Oakway Only</span>
            </div>
            <span className="rounded bg-amber-200/70 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-900 uppercase dark:bg-amber-500/20 dark:text-amber-300">
              Never Exported to Clients
            </span>
          </div>

          <div>
            <label htmlFor="ql-internal-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Internal Notes / Root Cause / Pushback Context
            </label>
            <textarea
              id="ql-internal-notes"
              rows={2}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Private Oakway engineering context, contractual risk notes, or vendor escalation details..."
              className="mt-1 w-full rounded-xl border border-amber-300/80 bg-white p-3 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none dark:border-amber-500/30 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="ql-ext-ref" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              External / On-Site Reference (Optional)
            </label>
            <input
              id="ql-ext-ref"
              type="text"
              value={externalReference}
              onChange={(e) => setExternalReference(e.target.value)}
              placeholder="Optional vendor ticket ref, third-party contractor, or site contact note"
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <button
            type="button"
            onClick={() => setPushbackRisk((prev) => !prev)}
            aria-pressed={pushbackRisk}
            className={`flex min-h-[46px] w-full items-center justify-between rounded-xl border px-3.5 py-2 text-left transition-colors ${
              pushbackRisk
                ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200'
                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>
                <strong className="block text-xs font-semibold">Flag High Pushback Risk</strong>
                <span className="block text-[11px] opacity-80">
                  Internal MD watchlist &amp; contractual audit log only
                </span>
              </span>
            </span>
            <span className="font-mono text-xs font-semibold uppercase">
              {pushbackRisk ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
