import {
  EvidencePhoto,
  ReportAudienceMode,
  SiteProject,
  Ticket,
} from '../types';
import { formatUkDate, formatUkDateTime, isActiveTicket } from './analytics';

export interface ClientDependencyItem {
  ticketId: string;
  title: string;
  siteName: string;
  dependencyCategory:
    | 'Awaiting Site Access / Client Action'
    | 'Awaiting Third-Party / Vendor Coordination'
    | 'In Active Commissioning';
  statusLabel: string;
  summary: string;
}

export function formatDocumentRef(
  kind: 'report' | 'job',
  identifier?: string,
  isoDate?: string
): string {
  if (kind === 'job') {
    const cleanId = (identifier || 'TICKET').trim().toUpperCase();
    return `JOB-${cleanId}`;
  }
  const date = isoDate ? new Date(isoDate) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const yyyy = safeDate.getFullYear();
  const mm = String(safeDate.getMonth() + 1).padStart(2, '0');
  const dd = String(safeDate.getDate()).padStart(2, '0');
  return `OAK-RPT-${yyyy}${mm}${dd}`;
}

export function getSiteClientDisplayName(site: SiteProject | null): string {
  if (!site) return 'Oakway Storage Client Portfolio';
  return site.clientCompany?.trim() || site.client?.trim() || 'Oakway Storage Client';
}

export function getSiteAddressDisplay(site: SiteProject | null): string {
  if (!site) return 'United Kingdom';
  return site.siteAddress?.trim() || site.location?.trim() || 'United Kingdom';
}

export function getSiteContactDisplay(site: SiteProject | null): string {
  if (!site) return 'Site Management Team';
  return site.clientContact?.trim() || 'Client Site Representative';
}

/**
 * Strictly excludes any ticket marked clientVisible === false.
 */
export function getClientSafeTickets(tickets: Ticket[]): Ticket[] {
  return tickets.filter((ticket) => ticket.clientVisible !== false);
}

/**
 * Returns ONLY external-safe summary copy for a ticket.
 * Never returns internalNotes, rootCause, or pushback context.
 */
export function getClientSafeTicketSummary(ticket: Ticket): string {
  const summary = (ticket.clientSummary ?? '').trim();
  if (summary) return summary;
  const desc = (ticket.description ?? '').trim();
  if (desc) return desc;
  return `${ticket.domain} commissioning and verification work recorded for ${ticket.title}.`;
}

/**
 * Translates internal ticket status into neutral client-facing wording.
 */
export function getClientSafeStatusLabel(status: Ticket['status']): string {
  if (status === 'Blocked / Pending External') {
    return 'Awaiting Site / External Action';
  }
  return status;
}

/**
 * Diplomatically reframes active client-visible dependencies without accusatory
 * blocker wording or internal blame attributions.
 */
export function getClientDependencies(
  tickets: Ticket[],
  sites: SiteProject[]
): ClientDependencyItem[] {
  const siteNameById = new Map(sites.map((s) => [s.id, s.shortName]));
  const clientSafe = getClientSafeTickets(tickets).filter(isActiveTicket);

  return clientSafe
    .filter(
      (ticket) =>
        ticket.status === 'Blocked / Pending External' ||
        ticket.blockerOwner === 'Client / Site Access' ||
        ticket.blockerOwner === 'Third-Party / Hardware Vendor'
    )
    .map((ticket) => {
      const dependencyCategory: ClientDependencyItem['dependencyCategory'] =
        ticket.blockerOwner === 'Client / Site Access'
          ? 'Awaiting Site Access / Client Action'
          : ticket.blockerOwner === 'Third-Party / Hardware Vendor'
          ? 'Awaiting Third-Party / Vendor Coordination'
          : 'In Active Commissioning';

      return {
        ticketId: ticket.id,
        title: ticket.title,
        siteName: siteNameById.get(ticket.siteId) ?? 'Site',
        dependencyCategory,
        statusLabel: getClientSafeStatusLabel(ticket.status),
        summary: getClientSafeTicketSummary(ticket),
      };
    });
}

export function splitBeforeAfterPhotos(photos: EvidencePhoto[]): {
  before: EvidencePhoto[];
  after: EvidencePhoto[];
  hasPair: boolean;
} {
  const safePhotos = Array.isArray(photos) ? photos : [];
  const before = safePhotos.filter((p) => p.tag === 'Before / Issue');
  const after = safePhotos.filter((p) => p.tag === 'After / Verified');
  return {
    before,
    after,
    hasPair: before.length > 0 && after.length > 0,
  };
}

/**
 * Generates a strictly client-safe update message for WhatsApp / Mail / Clipboard.
 * Guaranteed never to include internalNotes, pushbackRisk, or internal audit chatter.
 */
export function buildClientTicketShareText(
  ticket: Ticket,
  site?: SiteProject | null
): string {
  const siteLabel = site ? site.shortName : 'Oakway Project Site';
  const clientLabel = site ? getSiteClientDisplayName(site) : '';
  const safeStatus = getClientSafeStatusLabel(ticket.status);
  const safeSummary = getClientSafeTicketSummary(ticket);
  const photoCount = (ticket.evidencePhotos ?? []).length;

  const lines: string[] = [
    `Oakway Storage | Pointer Group — Service Update (${formatDocumentRef('job', ticket.id)})`,
    `Site: ${siteLabel}${clientLabel ? ` (${clientLabel})` : ''}`,
    `Item: ${ticket.id} — ${ticket.title}`,
    `Status: ${safeStatus}`,
    '',
    `Summary: ${safeSummary}`,
  ];

  if (photoCount > 0) {
    lines.push(`Photographic Evidence: ${photoCount} site photo${photoCount === 1 ? '' : 's'} attached.`);
  }

  if (ticket.clientSignOff) {
    lines.push(
      `On-Site Sign-Off: ${ticket.clientSignOff.signerName}${
        ticket.clientSignOff.signerRole ? ` (${ticket.clientSignOff.signerRole})` : ''
      } on ${formatUkDateTime(ticket.clientSignOff.signedAt)}`
    );
  }

  lines.push('', `Updated: ${formatUkDate(ticket.updatedAt)} · Prepared by Oakway Storage`);
  return lines.join('\n');
}

export function buildReportShareText(params: {
  audience: ReportAudienceMode;
  reportTitle: string;
  selectedSite: SiteProject | null;
  sites: SiteProject[];
  tickets: Ticket[];
  readiness: number;
  dailyLogCount: number;
}): string {
  const { audience, reportTitle, selectedSite, sites, tickets, readiness, dailyLogCount } = params;
  const scopeLabel = selectedSite
    ? `${selectedSite.shortName} (${getSiteClientDisplayName(selectedSite)})`
    : `All Sites Portfolio (${sites.length} site${sites.length === 1 ? '' : 's'})`;
  const ref = formatDocumentRef('report');

  if (audience === 'client') {
    const safeTickets = getClientSafeTickets(tickets);
    const activeSafe = safeTickets.filter(isActiveTicket);
    const dependencies = getClientDependencies(safeTickets, sites);

    const lines = [
      `Oakway Storage | Pointer Group — Client Project Update`,
      `Ref: ${ref} · ${reportTitle}`,
      `Site: ${scopeLabel}`,
      `Commissioning Readiness: ${readiness}%`,
      `Active Items: ${activeSafe.length} · Pending Site / External Actions: ${dependencies.length}`,
    ];

    if (dailyLogCount > 0) {
      lines.push(`Daily Engineering Logs Included: ${dailyLogCount}`);
    }

    if (safeTickets.length > 0) {
      lines.push('', 'Key Work Items:');
      for (const t of safeTickets.slice(0, 5)) {
        lines.push(`• ${t.id} (${getClientSafeStatusLabel(t.status)}): ${getClientSafeTicketSummary(t)}`);
      }
    }

    lines.push('', `Issued: ${formatUkDate(new Date().toISOString())} · Approved by Alvin Clarke, Managing Director`);
    return lines.join('\n');
  }

  // Internal Executive Summary
  const activeCount = tickets.filter(isActiveTicket).length;
  const pushbackCount = tickets.filter((t) => isActiveTicket(t) && t.pushbackRisk).length;
  return [
    `[INTERNAL ONLY] Oakway OpsHub Executive Brief (${ref})`,
    `Scope: ${scopeLabel}`,
    `Readiness: ${readiness}% · Active Tickets: ${activeCount} · Pushback Risks: ${pushbackCount}`,
    `Daily Logs: ${dailyLogCount} · Issued: ${formatUkDate(new Date().toISOString())}`,
  ].join('\n');
}

export async function shareOrCopyText(
  title: string,
  text: string
): Promise<'shared' | 'copied' | 'failed'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch (err) {
      // If user dismissed native share sheet, do not report failure
      if (err instanceof Error && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      // Fall through to legacy textarea copy
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return 'copied';
    } catch {
      return 'failed';
    }
  }

  return 'failed';
}
