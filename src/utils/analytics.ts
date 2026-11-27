import {
  AuditLogEntry,
  BLOCKER_OWNERS,
  BlockerOwner,
  CommissioningItem,
  DailyLogEntry,
  ENGINEERING_DOMAINS,
  EngineeringDomain,
  MATRIX_STATUS_ORDER,
  MatrixCheckStatus,
  MdFeedbackNote,
  RagStatus,
  SiteProject,
  Ticket,
  TicketStatus,
} from '../types';

export const CHECK_STATUS_WEIGHTS: Record<MatrixCheckStatus, number> = {
  Pending: 0,
  'In Calibration': 0.5,
  'Field Verified': 0.85,
  'MD Signed Off': 1,
};

export function calculateReadiness(items: CommissioningItem[]): number {
  if (!items || items.length === 0) return 0;
  const total = items.reduce(
    (sum, item) => sum + (CHECK_STATUS_WEIGHTS[item.status] ?? 0),
    0
  );
  const ratio = total / items.length;
  if (!Number.isFinite(ratio)) return 0;
  return Math.round(ratio * 100);
}

export function getNextMatrixStatus(current: MatrixCheckStatus): MatrixCheckStatus {
  const index = MATRIX_STATUS_ORDER.indexOf(current);
  if (index === -1) return MATRIX_STATUS_ORDER[0];
  return MATRIX_STATUS_ORDER[(index + 1) % MATRIX_STATUS_ORDER.length];
}

export interface DomainReadinessSummary {
  domain: EngineeringDomain;
  readiness: number;
  completedCount: number;
  totalCount: number;
}

export function calculateDomainReadiness(items: CommissioningItem[]): DomainReadinessSummary[] {
  return ENGINEERING_DOMAINS.map((domain) => {
    const domainItems = items.filter((c) => c.domain === domain);
    const completedCount = domainItems.filter(
      (c) => c.status === 'Field Verified' || c.status === 'MD Signed Off'
    ).length;
    return {
      domain,
      readiness: calculateReadiness(domainItems),
      completedCount,
      totalCount: domainItems.length,
    };
  });
}

export function isActiveTicket(ticket: Ticket): boolean {
  return ticket.status !== 'Signed Off';
}

export function isExternalBlocker(ticket: Ticket): boolean {
  return (
    ticket.status === 'Blocked / Pending External' ||
    (isActiveTicket(ticket) &&
      (ticket.blockerOwner === 'Client / Site Access' ||
        ticket.blockerOwner === 'Third-Party / Hardware Vendor'))
  );
}

export function calculateRagStatus(
  readiness: number,
  tickets: Ticket[],
  totalChecks = 0
): { status: RagStatus; reason: string } {
  const activeTickets = tickets.filter(isActiveTicket);

  if (totalChecks === 0 && tickets.length === 0) {
    return {
      status: 'Green',
      reason: 'Awaiting commissioning items and field tickets',
    };
  }

  const criticalBlocked = activeTickets.filter(
    (t) => t.status === 'Blocked / Pending External' && (t.priority === 'Critical' || t.pushbackRisk)
  );
  const pushbackCount = activeTickets.filter((t) => t.pushbackRisk).length;

  if (criticalBlocked.length > 0 && readiness < 40) {
    return {
      status: 'Red',
      reason: `${criticalBlocked.length} external blocker${criticalBlocked.length > 1 ? 's' : ''} stalling early readiness`,
    };
  }
  if (criticalBlocked.length >= 2) {
    return {
      status: 'Red',
      reason: `${criticalBlocked.length} high-impact external blockers require escalation`,
    };
  }
  if (criticalBlocked.length > 0 || pushbackCount > 0 || (totalChecks > 0 && readiness < 75)) {
    if (pushbackCount > 0) {
      return {
        status: 'Amber',
        reason: `${pushbackCount} active pushback risk${pushbackCount > 1 ? 's' : ''} under audit watch`,
      };
    }
    return {
      status: 'Amber',
      reason: 'Active commissioning & calibration in progress',
    };
  }
  return {
    status: 'Green',
    reason: 'On programme with zero external blockers',
  };
}

export interface BlockerOwnerBreakdown {
  owner: BlockerOwner;
  count: number;
  blockedCount: number;
  pushbackCount: number;
  percentage: number;
}

export function calculateBlockerAccountability(tickets: Ticket[]): BlockerOwnerBreakdown[] {
  const activeTickets = tickets.filter(isActiveTicket);
  const total = activeTickets.length;

  return BLOCKER_OWNERS.map((owner) => {
    const owned = activeTickets.filter((t) => t.blockerOwner === owner);
    const blockedCount = owned.filter((t) => t.status === 'Blocked / Pending External').length;
    const pushbackCount = owned.filter((t) => t.pushbackRisk).length;
    const pct = total === 0 ? 0 : Math.round((owned.length / total) * 100);
    return {
      owner,
      count: owned.length,
      blockedCount,
      pushbackCount,
      percentage: Number.isFinite(pct) ? pct : 0,
    };
  });
}

export interface TicketFilterOptions {
  siteId: string; // 'all' or specific siteId
  chip: string;
  searchQuery?: string;
  statusFilter?: TicketStatus | 'All';
  blockerOwnerFilter?: BlockerOwner | 'All';
  activeOnly?: boolean;
}

export function filterTickets(tickets: Ticket[], options: TicketFilterOptions): Ticket[] {
  const q = (options.searchQuery ?? '').trim().toLowerCase();

  return tickets.filter((ticket) => {
    if (options.siteId !== 'all' && ticket.siteId !== options.siteId) {
      return false;
    }
    if (options.statusFilter && options.statusFilter !== 'All' && ticket.status !== options.statusFilter) {
      return false;
    }
    if (
      options.blockerOwnerFilter &&
      options.blockerOwnerFilter !== 'All' &&
      ticket.blockerOwner !== options.blockerOwnerFilter
    ) {
      return false;
    }
    if (options.activeOnly && !isActiveTicket(ticket)) {
      return false;
    }

    switch (options.chip) {
      case 'All':
        break;
      case 'Pushback Risk':
        if (!ticket.pushbackRisk || ticket.status === 'Signed Off') return false;
        break;
      case 'Blocked':
        if (ticket.status !== 'Blocked / Pending External') return false;
        break;
      case 'Sign-Off Queue':
        if (ticket.status !== 'Field Verified') return false;
        break;
      default:
        if (ticket.domain !== options.chip) return false;
    }

    if (q) {
      const searchable = [
        ticket.id,
        ticket.title,
        ticket.description,
        ticket.domain,
        ticket.assignee,
        ticket.loggedBy,
        ticket.blockerOwner,
        ticket.externalReference,
        ticket.rootCause,
      ]
        .join(' ')
        .toLowerCase();
      if (!searchable.includes(q)) return false;
    }

    return true;
  });
}

export function sortAuditLogsNewestFirst(logs: AuditLogEntry[]): AuditLogEntry[] {
  return [...logs].sort((a, b) => {
    const ta = new Date(a.timestamp).getTime();
    const tb = new Date(b.timestamp).getTime();
    return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
  });
}

export function getTicketAuditLogs(logs: AuditLogEntry[], ticketId: string): AuditLogEntry[] {
  return sortAuditLogsNewestFirst(logs.filter((entry) => entry.ticketId === ticketId));
}

export function generateNextTicketId(siteCode: string, existingTickets: Ticket[]): string {
  const cleanCode = siteCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'OPS';
  const prefix = `${cleanCode}-`;
  let maxNum = 0;
  for (const ticket of existingTickets) {
    if (ticket.id.startsWith(prefix)) {
      const parsed = Number.parseInt(ticket.id.slice(prefix.length), 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

export function formatUkDateTime(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const day = String(date.getDate()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hours}:${mins}`;
}

export function formatUkDate(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const day = String(date.getDate()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatFeedbackForMessaging(notes: MdFeedbackNote[]): string {
  if (notes.length === 0) {
    return 'Oakway OpsHub — MD Feedback Notes\nNo customisation notes logged yet.';
  }
  const header = `Oakway OpsHub — MD Customisation Notes (${formatUkDate(new Date().toISOString())})`;
  const lines = notes.map(
    (item, idx) =>
      `${idx + 1}. [${item.priority}] (${item.module} · ${item.status})\n   ${item.note}`
  );
  return `${header}\n${'─'.repeat(42)}\n${lines.join('\n\n')}`;
}

export function deriveSiteCode(siteName: string, existingSites: SiteProject[]): string {
  const words = siteName
    .trim()
    .split(/[\s–-]+/)
    .filter((w) => w.length > 0 && /^[a-zA-Z]/.test(w));

  const base =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : (words[0]?.slice(0, 2) || 'ST').toUpperCase();

  const existingCodes = new Set(existingSites.map((s) => s.code.toUpperCase()));
  if (!existingCodes.has(base)) return base;

  for (let i = 2; i <= 9; i++) {
    const candidate = `${base.slice(0, 2)}${i}`;
    if (!existingCodes.has(candidate)) return candidate;
  }
  return `S${existingSites.length + 1}`;
}

export function generateNextDailyLogId(existingLogs: DailyLogEntry[]): string {
  const prefix = 'LOG-';
  let maxNum = 0;
  for (const log of existingLogs) {
    if (log.id.startsWith(prefix)) {
      const parsed = Number.parseInt(log.id.slice(prefix.length), 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

export function sortDailyLogsChronologically(
  logs: DailyLogEntry[],
  order: 'desc' | 'asc' = 'desc'
): DailyLogEntry[] {
  const dir = order === 'desc' ? -1 : 1;
  return [...logs].sort((a, b) => {
    const dateCompare = a.date.localeCompare(b.date);
    if (dateCompare !== 0) return dateCompare * dir;
    const ta = new Date(a.createdAt).getTime();
    const tb = new Date(b.createdAt).getTime();
    const safeA = Number.isNaN(ta) ? 0 : ta;
    const safeB = Number.isNaN(tb) ? 0 : tb;
    return (safeA - safeB) * dir;
  });
}

export interface DailyLogDateGroup {
  date: string;
  totalHours: number;
  entries: DailyLogEntry[];
}

export function groupDailyLogsByDate(
  logs: DailyLogEntry[],
  order: 'desc' | 'asc' = 'desc'
): DailyLogDateGroup[] {
  const sorted = sortDailyLogsChronologically(logs, order);
  const groups = new Map<string, DailyLogEntry[]>();

  for (const entry of sorted) {
    const list = groups.get(entry.date);
    if (list) {
      list.push(entry);
    } else {
      groups.set(entry.date, [entry]);
    }
  }

  return Array.from(groups.entries()).map(([date, entries]) => {
    const totalHours = entries.reduce((sum, item) => {
      const hrs = typeof item.hoursSpent === 'number' && Number.isFinite(item.hoursSpent)
        ? item.hoursSpent
        : 0;
      return sum + hrs;
    }, 0);
    return {
      date,
      totalHours: Math.round(totalHours * 10) / 10,
      entries,
    };
  });
}

export function formatIsoDateUk(isoDate: string): string {
  if (!isoDate) return '—';
  // Handle YYYY-MM-DD cleanly without local timezone shifting across midnight
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (match) {
    const year = match[1];
    const monthIndex = Number.parseInt(match[2], 10) - 1;
    const day = match[3];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[monthIndex];
    if (month) return `${day} ${month} ${year}`;
  }
  return formatUkDate(isoDate);
}

