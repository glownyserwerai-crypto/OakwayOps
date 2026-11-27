import React, { useState } from 'react';
import {
  AlertTriangle,
  FolderPlus,
  Kanban,
  Plus,
  Search,
  ShieldAlert,
  Table2,
  X,
} from 'lucide-react';
import {
  AuditLogEntry,
  BlockerOwner,
  ENGINEERING_DOMAINS,
  RoleView,
  SiteProject,
  TICKET_STATUSES,
  Ticket,
} from '../../types';
import { filterTickets, formatUkDateTime, getTicketAuditLogs } from '../../utils/analytics';
import { PriorityText, TicketStatusBadge } from '../ui/StatusIndicators';

interface TicketingModuleProps {
  selectedSite: SiteProject | null;
  sites: SiteProject[];
  tickets: Ticket[];
  auditLogs: AuditLogEntry[];
  roleView: RoleView;
  activeChip: string;
  ownerFilter: BlockerOwner | null;
  onChangeChip: (chip: string) => void;
  onClearOwnerFilter: () => void;
  onOpenTicket: (ticketId: string) => void;
  onOpenQuickLog: () => void;
  onOpenCreateFirstSite: () => void;
}

const FILTER_CHIPS = [
  'All',
  'Pushback Risk',
  'Blocked',
  'Sign-Off Queue',
  ...ENGINEERING_DOMAINS,
];

export const TicketingModule: React.FC<TicketingModuleProps> = ({
  selectedSite,
  sites,
  tickets,
  auditLogs,
  roleView,
  activeChip,
  ownerFilter,
  onChangeChip,
  onClearOwnerFilter,
  onOpenTicket,
  onOpenQuickLog,
  onOpenCreateFirstSite,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [desktopMode, setDesktopMode] = useState<'table' | 'kanban'>('table');

  const scopedTotalTickets = selectedSite
    ? tickets.filter((t) => t.siteId === selectedSite.id).length
    : tickets.length;

  const filtered = filterTickets(tickets, {
    siteId: selectedSite ? selectedSite.id : 'all',
    chip: activeChip,
    searchQuery,
    blockerOwnerFilter: ownerFilter ?? 'All',
    activeOnly: Boolean(ownerFilter && activeChip === 'All'),
  });

  const siteNameById = new Map(sites.map((s) => [s.id, s.shortName]));

  if (sites.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-base font-bold text-slate-900 dark:text-slate-50">
          Tickets &amp; Immutable Audit Trail
        </h1>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Create your first site or project before logging field engineering tickets, blocker ownership, and audit evidence.
        </p>
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={onOpenCreateFirstSite}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-500"
          >
            <FolderPlus className="h-4 w-4 shrink-0" />
            <span>Create First Site / Project</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-50 sm:text-lg">
              Tickets &amp; Immutable Audit Trail
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {selectedSite ? selectedSite.shortName : 'All Sites'} ·{' '}
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {filtered.length}
              </span>{' '}
              ticket{filtered.length === 1 ? '' : 's'} shown
              {roleView === 'md' ? ' · Tap any item to inspect audit trail or sign off' : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Desktop Table / Kanban Toggle */}
            <div
              role="group"
              aria-label="Desktop ticket layout"
              className="hidden items-center rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950 lg:flex"
            >
              <button
                type="button"
                onClick={() => setDesktopMode('table')}
                aria-pressed={desktopMode === 'table'}
                className={`flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  desktopMode === 'table'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => setDesktopMode('kanban')}
                aria-pressed={desktopMode === 'kanban'}
                className={`flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  desktopMode === 'kanban'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Kanban className="h-3.5 w-3.5" />
                <span>Kanban</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenQuickLog}
              className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-sky-500 active:scale-[0.99] sm:w-auto"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">Quick Log Ticket</span>
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative mt-3.5">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <label htmlFor="ticket-search" className="sr-only">
            Search tickets by ID, title, owner, or external reference
          </label>
          <input
            id="ticket-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by ticket ID, CODESYS, hydraulics, sensor, owner, or external reference..."
            className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-10 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Horizontal Swipeable Filter Chips */}
        <div
          role="group"
          aria-label="Ticket filters"
          className="no-scrollbar -mx-1 mt-3 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5"
        >
          {FILTER_CHIPS.map((chip) => {
            const selected = activeChip === chip;
            const isDangerChip = chip === 'Pushback Risk' || chip === 'Blocked';
            return (
              <button
                key={chip}
                type="button"
                onClick={() => onChangeChip(chip)}
                aria-pressed={selected}
                className={`min-h-[38px] shrink-0 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                  selected
                    ? isDangerChip
                      ? 'border-rose-500 bg-rose-600 text-white'
                      : 'border-slate-900 bg-slate-900 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {chip}
              </button>
            );
          })}
        </div>

        {/* Active Blocker / Owner Drill-Down Context Strip */}
        {(activeChip === 'Blocked' || ownerFilter) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
            <div className="flex min-w-0 items-center gap-2 font-medium">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
              <span className="truncate">
                {activeChip === 'Blocked'
                  ? `Showing ${filtered.length} active blocker${filtered.length === 1 ? '' : 's'}${
                      ownerFilter ? ` · ${ownerFilter}` : ''
                    }`
                  : `Showing ${filtered.length} open item${filtered.length === 1 ? '' : 's'} · Owner: ${ownerFilter}`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClearOwnerFilter();
                onChangeChip('All');
              }}
              className="flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 text-[11px] font-semibold text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-500/40 dark:bg-slate-950 dark:text-rose-300 dark:hover:bg-rose-500/20"
            >
              <span>Show all tickets</span>
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {/* Empty States */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-10 text-center dark:border-slate-800 dark:bg-slate-900">
          {scopedTotalTickets === 0 ? (
            <>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                No tickets logged yet
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Log your first field engineering issue, blocker, or commissioning snag. Every change automatically records a timestamped audit entry.
              </p>
              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  onClick={onOpenQuickLog}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 text-xs font-semibold text-white hover:bg-sky-500"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>Log First Ticket</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                No matching tickets
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Clear your filter chip or search query to view all tickets.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearOwnerFilter();
                    onChangeChip('All');
                    setSearchQuery('');
                  }}
                  className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  Reset Filters
                </button>
                <button
                  type="button"
                  onClick={onOpenQuickLog}
                  className="min-h-[42px] rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500"
                >
                  Quick Log Ticket
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        <>
          {/* Mobile & Tablet Scannable Cards (< lg) */}
          <div className="space-y-2.5 lg:hidden">
            {filtered.map((ticket) => {
              const auditCount = getTicketAuditLogs(auditLogs, ticket.id).length;
              return (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => onOpenTicket(ticket.id)}
                  className="block w-full rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors active:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:active:bg-slate-800/70"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-sky-700 dark:text-sky-400">
                        {ticket.id}
                      </span>
                      <PriorityText priority={ticket.priority} />
                      {!selectedSite && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          · {siteNameById.get(ticket.siteId)}
                        </span>
                      )}
                    </div>
                    <TicketStatusBadge status={ticket.status} />
                  </div>

                  <h2 className="mt-2 text-sm font-semibold leading-snug text-slate-900 dark:text-slate-50">
                    {ticket.title}
                  </h2>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span>{ticket.domain}</span>
                    <span aria-hidden="true">·</span>
                    <span>Owner: {ticket.blockerOwner}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ticket.assignee}</span>
                  </div>

                  {ticket.externalReference && (
                    <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Ref: {ticket.externalReference}
                    </div>
                  )}

                  {ticket.pushbackRisk && (
                    <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        High Pushback Risk · {auditCount} audit log{auditCount === 1 ? '' : 's'}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Desktop View (lg+): Structured Table or Kanban Board */}
          <div className="hidden lg:block">
            {desktopMode === 'table' ? (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                      <th className="px-4 py-3">ID</th>
                      <th className="px-4 py-3">Issue &amp; Domain</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3">Blocker Owner</th>
                      <th className="px-4 py-3">Owner</th>
                      <th className="px-4 py-3 text-right">Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800/80">
                    {filtered.map((ticket) => (
                      <tr
                        key={ticket.id}
                        className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <td className="px-4 py-3.5 align-top font-mono font-semibold whitespace-nowrap text-sky-700 dark:text-sky-400">
                          <button
                            type="button"
                            onClick={() => onOpenTicket(ticket.id)}
                            className="hover:underline focus-visible:outline-2 focus-visible:outline-sky-500"
                          >
                            {ticket.id}
                          </button>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <button
                            type="button"
                            onClick={() => onOpenTicket(ticket.id)}
                            className="text-left font-semibold text-slate-900 hover:text-sky-600 dark:text-slate-50 dark:hover:text-sky-400"
                          >
                            {ticket.title}
                          </button>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <span>{ticket.domain}</span>
                            {!selectedSite && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{siteNameById.get(ticket.siteId)}</span>
                              </>
                            )}
                            {ticket.externalReference && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Ref: {ticket.externalReference}</span>
                              </>
                            )}
                            {ticket.pushbackRisk && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                                  <ShieldAlert className="h-3 w-3" />
                                  Pushback Risk
                                </span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-top whitespace-nowrap">
                          <TicketStatusBadge status={ticket.status} />
                        </td>
                        <td className="px-4 py-3.5 align-top whitespace-nowrap">
                          <PriorityText priority={ticket.priority} />
                        </td>
                        <td className="px-4 py-3.5 align-top text-slate-700 dark:text-slate-300">
                          {ticket.blockerOwner}
                        </td>
                        <td className="px-4 py-3.5 align-top whitespace-nowrap text-slate-700 dark:text-slate-300">
                          {ticket.assignee}
                        </td>
                        <td className="px-4 py-3.5 align-top text-right font-mono text-[11px] tabular-nums whitespace-nowrap text-slate-500 dark:text-slate-400">
                          {formatUkDateTime(ticket.updatedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-3">
                {TICKET_STATUSES.map((colStatus) => {
                  const colTickets = filtered.filter((t) => t.status === colStatus);
                  return (
                    <div
                      key={colStatus}
                      className="flex min-h-[360px] flex-col rounded-2xl border border-slate-200 bg-slate-100/70 p-2.5 dark:border-slate-800 dark:bg-slate-900/60"
                    >
                      <div className="mb-2.5 flex items-center justify-between px-1">
                        <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {colStatus === 'Blocked / Pending External' ? 'Blocked (Ext)' : colStatus}
                        </span>
                        <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                          {colTickets.length}
                        </span>
                      </div>

                      <div className="flex-1 space-y-2">
                        {colTickets.map((ticket) => (
                          <button
                            key={ticket.id}
                            type="button"
                            onClick={() => onOpenTicket(ticket.id)}
                            className="block w-full rounded-xl border border-slate-200 bg-white p-3 text-left transition-colors hover:border-sky-400 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-sky-500/60"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-mono text-[11px] font-bold text-sky-700 dark:text-sky-400">
                                {ticket.id}
                              </span>
                              <PriorityText priority={ticket.priority} />
                            </div>
                            <div className="mt-1.5 text-xs font-semibold leading-snug text-slate-900 dark:text-slate-100">
                              {ticket.title}
                            </div>
                            <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                              {ticket.blockerOwner}
                            </div>
                            {ticket.pushbackRisk && (
                              <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                <ShieldAlert className="h-3 w-3 shrink-0" />
                                <span>Pushback Risk</span>
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
