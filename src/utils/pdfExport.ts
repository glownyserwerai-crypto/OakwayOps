import { jsPDF } from 'jspdf';
import {
  AuditLogEntry,
  CommissioningItem,
  DailyLogEntry,
  DEFAULT_FIELD_ENGINEER,
  MANAGING_DIRECTOR,
  ReportAudienceMode,
  ReportMode,
  ReportSectionConfig,
  SiteProject,
  Ticket,
} from '../types';
import {
  calculateBlockerAccountability,
  calculateDomainReadiness,
  calculateRagStatus,
  calculateReadiness,
  formatIsoDateUk,
  formatUkDate,
  formatUkDateTime,
  getTicketAuditLogs,
  isActiveTicket,
  isExternalBlocker,
  sortDailyLogsChronologically,
} from './analytics';
import {
  formatDocumentRef,
  getClientDependencies,
  getClientSafeStatusLabel,
  getClientSafeTicketSummary,
  getClientSafeTickets,
  getSiteAddressDisplay,
  getSiteClientDisplayName,
  getSiteContactDisplay,
  splitBeforeAfterPhotos,
} from './clientDocuments';

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN_X = 14;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const TOP_Y = 16;
const BOTTOM_LIMIT = 278;

const CHAR_REPLACEMENTS: Record<string, string> = {
  '\u2013': '-',
  '\u2014': '-',
  '\u2018': "'",
  '\u2019': "'",
  '\u201A': "'",
  '\u201C': '"',
  '\u201D': '"',
  '\u201E': '"',
  '\u2022': '-',
  '\u2026': '...',
  '\u00B7': '-',
  '\u2264': '<=',
  '\u2265': '>=',
  '\u00B1': '+/-',
  '\u00D7': 'x',
  '\u2192': '->',
  '\u00A0': ' ',
  'ą': 'a',
  'ć': 'c',
  'ę': 'e',
  'ł': 'l',
  'ń': 'n',
  'ó': 'o',
  'ś': 's',
  'ź': 'z',
  'ż': 'z',
  'Ą': 'A',
  'Ć': 'C',
  'Ę': 'E',
  'Ł': 'L',
  'Ń': 'N',
  'Ó': 'O',
  'Ś': 'S',
  'Ź': 'Z',
  'Ż': 'Z',
};

/**
 * Normalises smart punctuation and non-WinAnsi glyphs so jsPDF's built-in
 * Helvetica font renders crisp, selectable text with zero garbled characters.
 */
export function toPdfSafeText(input: string): string {
  if (!input) return '';
  let out = '';
  for (const ch of input) {
    if (CHAR_REPLACEMENTS[ch]) {
      out += CHAR_REPLACEMENTS[ch];
    } else if (ch === '\n' || ch === '\r' || ch === '\t') {
      out += ch === '\t' ? '  ' : ch;
    } else {
      const code = ch.charCodeAt(0);
      out += code >= 32 && code <= 255 ? ch : '';
    }
  }
  return out;
}

function slugifyFilename(value: string): string {
  return (
    toPdfSafeText(value)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'oakway'
  );
}

interface PdfCursor {
  doc: jsPDF;
  y: number;
  linesLog: string[];
}

function createCursor(): PdfCursor {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  return { doc, y: TOP_Y, linesLog: [] };
}

function ensureSpace(ctx: PdfCursor, neededMm: number): void {
  if (ctx.y + neededMm > BOTTOM_LIMIT) {
    ctx.doc.addPage();
    ctx.y = TOP_Y;
  }
}

function writeWrapped(
  ctx: PdfCursor,
  rawText: string,
  options: {
    x?: number;
    maxWidth?: number;
    fontSize?: number;
    fontStyle?: 'normal' | 'bold' | 'italic';
    color?: [number, number, number];
    lineHeight?: number;
    gapAfter?: number;
  } = {}
): void {
  const {
    x = MARGIN_X,
    maxWidth = CONTENT_W,
    fontSize = 9,
    fontStyle = 'normal',
    color = [30, 41, 59],
    lineHeight = fontSize * 0.45 + 0.8,
    gapAfter = 1.5,
  } = options;

  const safe = toPdfSafeText(rawText);
  ctx.linesLog.push(safe);
  ctx.doc.setFont('helvetica', fontStyle);
  ctx.doc.setFontSize(fontSize);
  ctx.doc.setTextColor(color[0], color[1], color[2]);

  const paragraphs = safe.split(/\r?\n/);
  for (const para of paragraphs) {
    if (!para.trim()) {
      ctx.y += lineHeight * 0.6;
      continue;
    }
    const wrapped = ctx.doc.splitTextToSize(para, maxWidth) as string[];
    for (const line of wrapped) {
      ensureSpace(ctx, lineHeight + 1);
      ctx.doc.text(line, x, ctx.y);
      ctx.y += lineHeight;
    }
  }
  ctx.y += gapAfter;
}

function drawSectionHeading(ctx: PdfCursor, numberLabel: string, title: string): void {
  ensureSpace(ctx, 14);
  ctx.y += 2;
  ctx.doc.setFillColor(241, 245, 249);
  ctx.doc.roundedRect(MARGIN_X, ctx.y - 4.8, CONTENT_W, 7.5, 1.2, 1.2, 'F');
  ctx.doc.setFont('helvetica', 'bold');
  ctx.doc.setFontSize(10);
  ctx.doc.setTextColor(15, 23, 42);
  const heading = toPdfSafeText(`${numberLabel}. ${title}`);
  ctx.linesLog.push(heading);
  ctx.doc.text(heading, MARGIN_X + 2.5, ctx.y);
  ctx.y += 6.2;
}

function drawCorporateHeader(
  ctx: PdfCursor,
  params: {
    title: string;
    subtitle: string;
    docRef: string;
    issueDate: string;
    badgeText: string;
    badgeBg: [number, number, number];
    badgeFg: [number, number, number];
    extraRightLine?: string;
  }
): void {
  const { doc } = ctx;

  // Brand line
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const brand = 'OAKWAY STORAGE | POINTER GROUP';
  ctx.linesLog.push(brand);
  doc.text(brand, MARGIN_X, ctx.y);

  // Audience badge on right
  const badgeSafe = toPdfSafeText(params.badgeText);
  ctx.linesLog.push(badgeSafe);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  const badgeW = doc.getTextWidth(badgeSafe) + 6;
  doc.setFillColor(params.badgeBg[0], params.badgeBg[1], params.badgeBg[2]);
  doc.roundedRect(PAGE_W - MARGIN_X - badgeW, ctx.y - 3.8, badgeW, 5.2, 1, 1, 'F');
  doc.setTextColor(params.badgeFg[0], params.badgeFg[1], params.badgeFg[2]);
  doc.text(badgeSafe, PAGE_W - MARGIN_X - badgeW + 3, ctx.y - 0.3);

  ctx.y += 5.5;

  // Title on left, Ref/Date on right
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  const safeTitle = toPdfSafeText(params.title);
  ctx.linesLog.push(safeTitle);
  const titleLines = doc.splitTextToSize(safeTitle, CONTENT_W - 58) as string[];
  doc.text(titleLines, MARGIN_X, ctx.y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  const refLine = toPdfSafeText(`Document Ref: ${params.docRef}`);
  ctx.linesLog.push(refLine);
  doc.text(refLine, PAGE_W - MARGIN_X, ctx.y - 1, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  const dateLine = toPdfSafeText(`Issue Date: ${params.issueDate}`);
  ctx.linesLog.push(dateLine);
  doc.text(dateLine, PAGE_W - MARGIN_X, ctx.y + 3.2, { align: 'right' });

  if (params.extraRightLine) {
    const extraSafe = toPdfSafeText(params.extraRightLine);
    ctx.linesLog.push(extraSafe);
    doc.text(extraSafe, PAGE_W - MARGIN_X, ctx.y + 7.2, { align: 'right' });
  }

  ctx.y += titleLines.length * 6 + 1;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const safeSub = toPdfSafeText(params.subtitle);
  ctx.linesLog.push(safeSub);
  const subLines = doc.splitTextToSize(safeSub, CONTENT_W - 56) as string[];
  doc.text(subLines, MARGIN_X, ctx.y);
  ctx.y += Math.max(subLines.length * 4.2, 5) + 2;

  // Divider line
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.line(MARGIN_X, ctx.y, PAGE_W - MARGIN_X, ctx.y);
  ctx.y += 5;
}

function drawMetaGrid(
  ctx: PdfCursor,
  items: { label: string; value: string }[]
): void {
  const cols = 2;
  const colW = CONTENT_W / cols;
  const rows = Math.ceil(items.length / cols);
  const rowH = 11.5;
  const boxH = rows * rowH + 4;

  ensureSpace(ctx, boxH + 3);
  ctx.doc.setDrawColor(203, 213, 225);
  ctx.doc.setFillColor(248, 250, 252);
  ctx.doc.setLineWidth(0.25);
  ctx.doc.roundedRect(MARGIN_X, ctx.y, CONTENT_W, boxH, 1.5, 1.5, 'FD');

  items.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cellX = MARGIN_X + 3 + col * colW;
    const cellY = ctx.y + 4.8 + row * rowH;

    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.setFontSize(7);
    ctx.doc.setTextColor(100, 116, 139);
    const lbl = toPdfSafeText(item.label.toUpperCase());
    ctx.doc.text(lbl, cellX, cellY);

    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.setFontSize(8.5);
    ctx.doc.setTextColor(15, 23, 42);
    const val = toPdfSafeText(item.value);
    ctx.linesLog.push(`${item.label}: ${val}`);
    const clipped = (ctx.doc.splitTextToSize(val, colW - 6) as string[])[0] ?? '';
    ctx.doc.text(clipped, cellX, cellY + 4.2);
  });

  ctx.y += boxH + 4;
}

function drawKpiRow(
  ctx: PdfCursor,
  kpis: { label: string; value: string; accent?: [number, number, number] }[]
): void {
  const gap = 3;
  const boxW = (CONTENT_W - gap * (kpis.length - 1)) / kpis.length;
  const boxH = 16;
  ensureSpace(ctx, boxH + 4);

  kpis.forEach((kpi, idx) => {
    const x = MARGIN_X + idx * (boxW + gap);
    ctx.doc.setDrawColor(203, 213, 225);
    ctx.doc.setFillColor(255, 255, 255);
    ctx.doc.setLineWidth(0.25);
    ctx.doc.roundedRect(x, ctx.y, boxW, boxH, 1.5, 1.5, 'FD');

    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(7.5);
    ctx.doc.setTextColor(100, 116, 139);
    ctx.doc.text(toPdfSafeText(kpi.label), x + 3, ctx.y + 5.2);

    const accent = kpi.accent ?? [15, 23, 42];
    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.setFontSize(12);
    ctx.doc.setTextColor(accent[0], accent[1], accent[2]);
    const valSafe = toPdfSafeText(kpi.value);
    ctx.linesLog.push(`${kpi.label}: ${valSafe}`);
    ctx.doc.text(valSafe, x + 3, ctx.y + 12.2);
  });

  ctx.y += boxH + 4.5;
}

function drawPageFooters(ctx: PdfCursor, docRef: string, footerNotice: string): void {
  const totalPages = ctx.doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    ctx.doc.setPage(p);
    ctx.doc.setDrawColor(226, 232, 240);
    ctx.doc.setLineWidth(0.25);
    ctx.doc.line(MARGIN_X, 285, PAGE_W - MARGIN_X, 285);

    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(7.5);
    ctx.doc.setTextColor(100, 116, 139);
    ctx.doc.text(
      toPdfSafeText(`Oakway Storage / Pointer Group - ${docRef} - ${footerNotice}`),
      MARGIN_X,
      290
    );
    ctx.doc.text(`Page ${p} of ${totalPages}`, PAGE_W - MARGIN_X, 290, { align: 'right' });
  }
}

function tryAddDataUrlImage(
  doc: jsPDF,
  dataUrl: string,
  x: number,
  y: number,
  w: number,
  h: number
): boolean {
  try {
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,/i.exec(dataUrl);
    if (!match) return false;
    const fmt = match[1].toUpperCase() === 'PNG' ? 'PNG' : 'JPEG';
    doc.addImage(dataUrl, fmt, x, y, w, h, undefined, 'FAST');
    return true;
  } catch {
    return false;
  }
}

export interface ReportPdfParams {
  audience: ReportAudienceMode;
  mode: ReportMode;
  modeLabel: string;
  modeSubtitle: string;
  sections: ReportSectionConfig;
  selectedSite: SiteProject | null;
  sites: SiteProject[];
  tickets: Ticket[];
  commissioningItems: CommissioningItem[];
  dailyLogs: DailyLogEntry[];
  auditLogs: AuditLogEntry[];
  architectureNotes: string;
  now?: Date;
}

export function buildReportPdfDocument(params: ReportPdfParams): {
  doc: jsPDF;
  filename: string;
  plainTextIndex: string;
} {
  const {
    audience,
    mode,
    modeLabel,
    modeSubtitle,
    sections,
    selectedSite,
    sites,
    tickets,
    commissioningItems,
    dailyLogs,
    auditLogs,
    architectureNotes,
    now = new Date(),
  } = params;

  const isClientMode = audience === 'client';
  const docRef = formatDocumentRef('report', undefined, now.toISOString());
  const issueDate = formatUkDate(now.toISOString());
  const dateIso = now.toISOString().slice(0, 10);

  const scopedTickets = selectedSite
    ? tickets.filter((t) => t.siteId === selectedSite.id)
    : tickets;

  // Hard Audience Sanitisation Boundary
  const visibleTickets = isClientMode
    ? getClientSafeTickets(scopedTickets)
    : scopedTickets;

  const scopedChecks = selectedSite
    ? commissioningItems.filter((c) => c.siteId === selectedSite.id)
    : commissioningItems;

  const scopedDailyLogs = sortDailyLogsChronologically(
    selectedSite
      ? dailyLogs.filter((d) => d.siteId === selectedSite.id)
      : dailyLogs,
    'asc'
  );

  const readiness = calculateReadiness(scopedChecks);
  const rag = calculateRagStatus(readiness, visibleTickets, scopedChecks.length);
  const activeCount = visibleTickets.filter(isActiveTicket).length;
  const externalCount = visibleTickets.filter(isExternalBlocker).length;
  const pushbackTickets = scopedTickets.filter((t) => t.pushbackRisk);
  const verifiedChecksCount = scopedChecks.filter(
    (c) => c.status === 'Field Verified' || c.status === 'MD Signed Off'
  ).length;
  const domainReadiness = calculateDomainReadiness(scopedChecks);
  const blockerBreakdown = calculateBlockerAccountability(scopedTickets);
  const clientDependencies = getClientDependencies(visibleTickets, sites);
  const siteNameById = new Map(sites.map((s) => [s.id, s.shortName]));

  const ctx = createCursor();

  drawCorporateHeader(ctx, {
    title: modeLabel,
    subtitle: modeSubtitle,
    docRef,
    issueDate,
    badgeText: isClientMode ? 'CLIENT-SAFE ISSUE' : 'CONFIDENTIAL - OAKWAY INTERNAL',
    badgeBg: isClientMode ? [16, 185, 129] : [245, 158, 11],
    badgeFg: isClientMode ? [255, 255, 255] : [15, 23, 42],
    extraRightLine: selectedSite ? selectedSite.shortName : 'Portfolio Consolidation',
  });

  drawMetaGrid(ctx, [
    {
      label: 'Client / Organisation',
      value: selectedSite ? getSiteClientDisplayName(selectedSite) : `${sites.length} Active Sites`,
    },
    {
      label: 'Site / Project',
      value: selectedSite ? selectedSite.name : 'All Sites Executive Rollup',
    },
    {
      label: 'Site Address',
      value: selectedSite ? getSiteAddressDisplay(selectedSite) : 'United Kingdom',
    },
    {
      label: 'Site Contact',
      value: selectedSite ? getSiteContactDisplay(selectedSite) : 'Site Management Team',
    },
    {
      label: 'Prepared By',
      value: `${DEFAULT_FIELD_ENGINEER} (Field Engineering & Automation)`,
    },
    {
      label: 'Approved By',
      value: `${MANAGING_DIRECTOR} (Managing Director)`,
    },
  ]);

  let sectionIndex = 1;
  const nextSectionNum = () => String(sectionIndex++).padStart(2, '0');

  // 01. Executive Summary
  if (sections.executiveSummary) {
    drawSectionHeading(
      ctx,
      nextSectionNum(),
      isClientMode ? 'Executive Progress Summary' : 'Executive Summary & Programme Status'
    );

    if (isClientMode) {
      drawKpiRow(ctx, [
        { label: 'Commissioning Readiness', value: `${readiness}%`, accent: [2, 132, 199] },
        {
          label: 'Verified Checks',
          value: `${verifiedChecksCount} / ${scopedChecks.length}`,
          accent: [5, 150, 105],
        },
        { label: 'Open Action Items', value: String(activeCount) },
        { label: 'Pending Dependencies', value: String(clientDependencies.length) },
      ]);

      const clientAssessment =
        scopedChecks.length === 0
          ? 'Initial commissioning baseline is currently being established for this workstream.'
          : readiness >= 85 && activeCount === 0
          ? 'Commissioning checks are tracking on schedule towards Site Acceptance Test (SAT) handover.'
          : clientDependencies.length > 0
          ? `Commissioning is progressing steadily with ${clientDependencies.length} pending site or third-party coordination item${clientDependencies.length === 1 ? '' : 's'} tracked below.`
          : 'Commissioning verification and calibration activities are actively in progress.';

      writeWrapped(ctx, clientAssessment, { fontSize: 9, gapAfter: 2.5 });
    } else {
      const ragColor: [number, number, number] =
        rag.status === 'Red'
          ? [225, 29, 72]
          : rag.status === 'Amber'
          ? [217, 119, 6]
          : [5, 150, 105];

      drawKpiRow(ctx, [
        { label: 'Programme Status', value: rag.status, accent: ragColor },
        { label: 'Commissioning Readiness', value: `${readiness}%`, accent: [2, 132, 199] },
        { label: 'Active / External Blockers', value: `${activeCount} / ${externalCount}` },
        {
          label: 'Pushback Risk Flags',
          value: String(pushbackTickets.length),
          accent: pushbackTickets.length > 0 ? [225, 29, 72] : [5, 150, 105],
        },
      ]);

      writeWrapped(ctx, `Assessment: ${rag.reason}`, { fontSize: 9, gapAfter: 2 });
    }

    const domainLine = domainReadiness
      .map((d) => `${d.domain} (${d.readiness}% - ${d.completedCount}/${d.totalCount})`)
      .join('  |  ');
    writeWrapped(ctx, `Domain Verification Progress: ${domainLine}`, {
      fontSize: 8.2,
      color: [71, 85, 105],
      gapAfter: 3,
    });
  }

  // 02. System Architecture & Technical Overview
  if (sections.systemArchitecture && architectureNotes.trim()) {
    drawSectionHeading(ctx, nextSectionNum(), 'System Architecture & Technical Overview');
    writeWrapped(ctx, architectureNotes.trim(), {
      fontSize: 8.6,
      lineHeight: 4.3,
      gapAfter: 3,
    });
  }

  // 03. Commissioning Verification Matrix
  if (sections.commissioningMatrix) {
    drawSectionHeading(ctx, nextSectionNum(), 'Commissioning Verification Matrix');
    if (scopedChecks.length === 0) {
      writeWrapped(ctx, 'No commissioning matrix checks recorded for this scope.', {
        fontSize: 8.5,
        color: [100, 116, 139],
      });
    } else {
      for (const check of scopedChecks) {
        ensureSpace(ctx, 13);
        ctx.doc.setDrawColor(226, 232, 240);
        ctx.doc.setLineWidth(0.2);
        ctx.doc.line(MARGIN_X, ctx.y - 2.5, PAGE_W - MARGIN_X, ctx.y - 2.5);

        const statusLabel = isClientMode
          ? check.status === 'MD Signed Off'
            ? 'Approved'
            : check.status
          : check.status;

        writeWrapped(ctx, `[${check.domain}]  ${check.item}`, {
          fontSize: 8.6,
          fontStyle: 'bold',
          color: [15, 23, 42],
          gapAfter: 0.4,
        });
        writeWrapped(
          ctx,
          `Spec: ${check.targetSpec}   |   Status: ${statusLabel}   |   Verified: ${check.verifiedBy || 'Pending'} (${formatUkDate(check.lastUpdated)})`,
          {
            fontSize: 7.8,
            color: [71, 85, 105],
            gapAfter: 2.2,
          }
        );
      }
    }
  }

  // 04. Client Dependencies / Work Summary OR Internal Blocker Accountability
  if (sections.blockerAccountability) {
    if (isClientMode) {
      drawSectionHeading(ctx, nextSectionNum(), 'Site Dependencies & Work Summary');

      if (clientDependencies.length > 0) {
        writeWrapped(ctx, 'Pending Site & Third-Party Coordination Items:', {
          fontSize: 8.8,
          fontStyle: 'bold',
          gapAfter: 1,
        });
        for (const dep of clientDependencies) {
          writeWrapped(
            ctx,
            `- [${dep.ticketId}] ${dep.title} (${dep.dependencyCategory} - ${dep.statusLabel}): ${dep.summary}`,
            { fontSize: 8.3, x: MARGIN_X + 2, maxWidth: CONTENT_W - 2, gapAfter: 1.5 }
          );
        }
        ctx.y += 1.5;
      }

      writeWrapped(ctx, 'Tracked Engineering & Commissioning Activities:', {
        fontSize: 8.8,
        fontStyle: 'bold',
        gapAfter: 1.2,
      });

      if (visibleTickets.length === 0) {
        writeWrapped(ctx, 'No client-visible engineering activities logged for this scope.', {
          fontSize: 8.4,
          color: [100, 116, 139],
        });
      } else {
        for (const ticket of visibleTickets) {
          ensureSpace(ctx, 16);
          const sitePrefix = !selectedSite ? ` (${siteNameById.get(ticket.siteId) ?? ''})` : '';
          writeWrapped(
            ctx,
            `${ticket.id}${sitePrefix} - ${ticket.title}  [${getClientSafeStatusLabel(ticket.status)} | ${ticket.domain}]`,
            { fontSize: 8.6, fontStyle: 'bold', gapAfter: 0.5 }
          );
          writeWrapped(ctx, getClientSafeTicketSummary(ticket), {
            fontSize: 8.2,
            color: [51, 65, 85],
            x: MARGIN_X + 2,
            maxWidth: CONTENT_W - 2,
            gapAfter: 2.2,
          });
        }
      }
    } else {
      drawSectionHeading(ctx, nextSectionNum(), 'Blocker Accountability & Issue Attribution');
      for (const row of blockerBreakdown) {
        writeWrapped(
          ctx,
          `- ${row.owner}: ${row.count} open (${row.percentage}%)${
            row.blockedCount > 0 ? ` - ${row.blockedCount} ACTIVELY BLOCKING` : ''
          }${row.pushbackCount > 0 ? ` - ${row.pushbackCount} pushback risk` : ''}`,
          { fontSize: 8.5, gapAfter: 1 }
        );
      }
      ctx.y += 1.5;
    }
  }

  // 05. Internal Pushback Risk & Full Audit Register (STRICTLY INTERNAL ONLY)
  if (!isClientMode && sections.pushbackAuditLog) {
    drawSectionHeading(ctx, nextSectionNum(), 'Pushback Risk & Contractual Audit Log (Internal Only)');

    if (visibleTickets.length === 0) {
      writeWrapped(ctx, 'No tickets recorded for this scope.', {
        fontSize: 8.4,
        color: [100, 116, 139],
      });
    } else {
      for (const ticket of visibleTickets) {
        ensureSpace(ctx, 22);
        const hiddenTag = ticket.clientVisible === false ? ' [HIDDEN FROM CLIENT]' : '';
        const riskTag = ticket.pushbackRisk ? ' [PUSHBACK RISK]' : '';
        const sitePrefix = !selectedSite ? ` (${siteNameById.get(ticket.siteId) ?? ''})` : '';

        writeWrapped(
          ctx,
          `${ticket.id}${sitePrefix} - ${ticket.title}${riskTag}${hiddenTag}`,
          {
            fontSize: 8.8,
            fontStyle: 'bold',
            color: ticket.pushbackRisk ? [190, 18, 60] : [15, 23, 42],
            gapAfter: 0.4,
          }
        );
        writeWrapped(
          ctx,
          `Status: ${ticket.status}  |  Priority: ${ticket.priority}  |  Owner: ${ticket.blockerOwner}  |  Domain: ${ticket.domain}`,
          { fontSize: 7.8, color: [71, 85, 105], gapAfter: 0.6 }
        );
        if (ticket.clientSummary) {
          writeWrapped(ctx, `Client Summary: ${ticket.clientSummary}`, {
            fontSize: 8,
            color: [30, 41, 59],
            x: MARGIN_X + 2,
            maxWidth: CONTENT_W - 2,
            gapAfter: 0.6,
          });
        }
        if (ticket.internalNotes) {
          writeWrapped(ctx, `Internal Notes (Oakway Only): ${ticket.internalNotes}`, {
            fontSize: 8,
            fontStyle: 'italic',
            color: [153, 27, 27],
            x: MARGIN_X + 2,
            maxWidth: CONTENT_W - 2,
            gapAfter: 0.8,
          });
        }

        const ticketLogs = getTicketAuditLogs(auditLogs, ticket.id).slice(0, 3);
        for (const entry of ticketLogs) {
          writeWrapped(
            ctx,
            `  > ${formatUkDateTime(entry.timestamp)} (${entry.actor}): ${entry.action}`,
            {
              fontSize: 7.5,
              color: [71, 85, 105],
              x: MARGIN_X + 2,
              maxWidth: CONTENT_W - 2,
              gapAfter: 0.4,
            }
          );
        }
        ctx.y += 2;
      }
    }
  }

  // 06. Daily Site Log Summary
  if (sections.dailySiteLog) {
    drawSectionHeading(ctx, nextSectionNum(), 'Daily Site Log Summary');
    if (scopedDailyLogs.length === 0) {
      writeWrapped(ctx, 'No daily site logs recorded for this scope.', {
        fontSize: 8.4,
        color: [100, 116, 139],
      });
    } else {
      const totalHours =
        Math.round(
          scopedDailyLogs.reduce(
            (sum, item) =>
              sum +
              (typeof item.hoursSpent === 'number' && Number.isFinite(item.hoursSpent)
                ? item.hoursSpent
                : 0),
            0
          ) * 10
        ) / 10;

      writeWrapped(
        ctx,
        `${scopedDailyLogs.length} logged field day${scopedDailyLogs.length === 1 ? '' : 's'} (${totalHours}h total recorded):`,
        { fontSize: 8.4, fontStyle: 'bold', gapAfter: 1.5 }
      );

      for (const log of scopedDailyLogs) {
        ensureSpace(ctx, 12);
        const siteLabel = !selectedSite ? ` - ${siteNameById.get(log.siteId) ?? ''}` : '';
        const hoursStr = log.hoursSpent ? ` (${log.hoursSpent}h)` : '';
        writeWrapped(
          ctx,
          `${formatIsoDateUk(log.date)}  |  ${log.category}${hoursStr}${siteLabel}  [${log.id}]`,
          { fontSize: 8.3, fontStyle: 'bold', gapAfter: 0.3 }
        );
        writeWrapped(ctx, log.summary, {
          fontSize: 8,
          color: [51, 65, 85],
          x: MARGIN_X + 2,
          maxWidth: CONTENT_W - 2,
          gapAfter: log.nextSteps ? 0.4 : 1.8,
        });
        if (log.nextSteps) {
          writeWrapped(ctx, `Next Steps: ${log.nextSteps}`, {
            fontSize: 7.8,
            fontStyle: 'italic',
            color: [71, 85, 105],
            x: MARGIN_X + 2,
            maxWidth: CONTENT_W - 2,
            gapAfter: 1.8,
          });
        }
      }
    }
  }

  // 07. Formal Sign-Off Block
  if (sections.formalSignOff) {
    drawSectionHeading(
      ctx,
      nextSectionNum(),
      mode === 'sat'
        ? 'Site Acceptance Test (SAT) Dual Handover Sign-Off'
        : 'Formal Executive Review & Sign-Off'
    );
    ensureSpace(ctx, 32);

    const colW = (CONTENT_W - 6) / 2;
    const boxY = ctx.y;
    const boxH = 26;

    // Left: Oakway Storage
    ctx.doc.setDrawColor(203, 213, 225);
    ctx.doc.setLineWidth(0.25);
    ctx.doc.roundedRect(MARGIN_X, boxY, colW, boxH, 1.5, 1.5, 'S');
    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.setFontSize(8);
    ctx.doc.setTextColor(15, 23, 42);
    ctx.doc.text('Oakway Storage / Pointer Group', MARGIN_X + 3, boxY + 5);
    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(7.8);
    ctx.doc.setTextColor(71, 85, 105);
    ctx.doc.text(`Managing Director: ${MANAGING_DIRECTOR}`, MARGIN_X + 3, boxY + 10);
    ctx.doc.text(`Lead Engineer: ${DEFAULT_FIELD_ENGINEER}`, MARGIN_X + 3, boxY + 14.2);
    ctx.doc.line(MARGIN_X + 3, boxY + 22, MARGIN_X + colW - 3, boxY + 22);
    ctx.doc.setFontSize(7);
    ctx.doc.text('Signature & Date', MARGIN_X + 3, boxY + 24.8);

    // Right: Client Representative
    const rightX = MARGIN_X + colW + 6;
    ctx.doc.roundedRect(rightX, boxY, colW, boxH, 1.5, 1.5, 'S');
    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.setFontSize(8);
    ctx.doc.setTextColor(15, 23, 42);
    ctx.doc.text(
      toPdfSafeText(selectedSite ? getSiteClientDisplayName(selectedSite) : 'Client Representative'),
      rightX + 3,
      boxY + 5
    );
    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(7.8);
    ctx.doc.setTextColor(71, 85, 105);
    ctx.doc.text(
      toPdfSafeText(`Contact: ${selectedSite ? getSiteContactDisplay(selectedSite) : 'Site Manager'}`),
      rightX + 3,
      boxY + 10
    );
    ctx.doc.text(`Issue Date: ${issueDate}`, rightX + 3, boxY + 14.2);
    ctx.doc.line(rightX + 3, boxY + 22, rightX + colW - 3, boxY + 22);
    ctx.doc.setFontSize(7);
    ctx.doc.text('Client Signature & Date', rightX + 3, boxY + 24.8);

    ctx.y = boxY + boxH + 4;
  }

  drawPageFooters(
    ctx,
    docRef,
    isClientMode ? 'Client-Safe External Issue' : 'Confidential Internal Executive Copy'
  );

  const siteSlug = slugifyFilename(selectedSite ? selectedSite.shortName : 'all-sites');
  const audienceTag = isClientMode ? 'client' : 'internal';
  const filename = `Oakway-${mode}-${siteSlug}-${audienceTag}-${dateIso}.pdf`;

  return {
    doc: ctx.doc,
    filename,
    plainTextIndex: ctx.linesLog.join('\n'),
  };
}

export function buildTicketJobCardPdfDocument(
  ticket: Ticket,
  site: SiteProject | null,
  now: Date = new Date()
): {
  doc: jsPDF;
  filename: string;
  plainTextIndex: string;
} {
  const docRef = formatDocumentRef('job', ticket.id, now.toISOString());
  const issueDate = formatUkDate(now.toISOString());
  const dateIso = now.toISOString().slice(0, 10);
  const safeStatus = getClientSafeStatusLabel(ticket.status);
  const safeSummary = getClientSafeTicketSummary(ticket);
  const { before, after } = splitBeforeAfterPhotos(ticket.evidencePhotos);

  const ctx = createCursor();

  drawCorporateHeader(ctx, {
    title: 'Client Service Completion Sheet',
    subtitle: 'Official Field Engineering & Commissioning Service Record',
    docRef,
    issueDate,
    badgeText: 'CLIENT-SAFE SERVICE RECORD',
    badgeBg: [16, 185, 129],
    badgeFg: [255, 255, 255],
    extraRightLine: `Status: ${safeStatus}`,
  });

  drawMetaGrid(ctx, [
    { label: 'Client / Organisation', value: getSiteClientDisplayName(site) },
    { label: 'Ticket Reference', value: `${ticket.id} (${ticket.domain})` },
    { label: 'Site Address', value: getSiteAddressDisplay(site) },
    { label: 'Site Contact', value: getSiteContactDisplay(site) },
    { label: 'Oakway Engineer', value: ticket.loggedBy },
    { label: 'Last Updated', value: formatUkDateTime(ticket.updatedAt) },
  ]);

  drawSectionHeading(ctx, '01', 'Work Scope & Service Summary');
  writeWrapped(ctx, ticket.title, { fontSize: 10.5, fontStyle: 'bold', gapAfter: 1.5 });
  writeWrapped(ctx, safeSummary || 'Service activity documented and verified on site.', {
    fontSize: 9,
    lineHeight: 4.6,
    gapAfter: 3,
  });

  if (ticket.correctiveAction && ticket.correctiveAction.trim()) {
    writeWrapped(ctx, 'Actions Completed / Next Steps:', {
      fontSize: 8.8,
      fontStyle: 'bold',
      gapAfter: 0.8,
    });
    writeWrapped(ctx, ticket.correctiveAction.trim(), {
      fontSize: 8.6,
      color: [51, 65, 85],
      gapAfter: 3,
    });
  }

  // Photographic Evidence (Before / After)
  if (before.length > 0 || after.length > 0) {
    drawSectionHeading(ctx, '02', 'Photographic Site Evidence');
    const allTagged = [
      ...before.map((p) => ({ ...p, group: 'Before / Issue' })),
      ...after.map((p) => ({ ...p, group: 'After / Verified' })),
    ];

    for (let i = 0; i < allTagged.length; i += 2) {
      ensureSpace(ctx, 56);
      const pair = allTagged.slice(i, i + 2);
      const cardW = (CONTENT_W - 6) / 2;
      const startY = ctx.y;

      pair.forEach((photo, idx) => {
        const x = MARGIN_X + idx * (cardW + 6);
        ctx.doc.setDrawColor(203, 213, 225);
        ctx.doc.roundedRect(x, startY, cardW, 50, 1.5, 1.5, 'S');
        ctx.doc.setFont('helvetica', 'bold');
        ctx.doc.setFontSize(7.5);
        ctx.doc.setTextColor(15, 23, 42);
        ctx.doc.text(toPdfSafeText(photo.group.toUpperCase()), x + 2.5, startY + 4.5);

        tryAddDataUrlImage(ctx.doc, photo.dataUrl, x + 2.5, startY + 6.5, cardW - 5, 34);

        ctx.doc.setFont('helvetica', 'normal');
        ctx.doc.setFontSize(7.2);
        ctx.doc.setTextColor(71, 85, 105);
        const cap = toPdfSafeText(photo.caption || formatUkDateTime(photo.timestamp));
        ctx.doc.text(cap.slice(0, 48), x + 2.5, startY + 46);
      });

      ctx.y = startY + 54;
    }
  }

  // On-Site Sign-Off Block
  drawSectionHeading(ctx, before.length > 0 || after.length > 0 ? '03' : '02', 'On-Site Sign-Off & Acceptance');
  ensureSpace(ctx, 36);

  const colW = (CONTENT_W - 6) / 2;
  const boxY = ctx.y;
  const boxH = 32;

  ctx.doc.setDrawColor(203, 213, 225);
  ctx.doc.roundedRect(MARGIN_X, boxY, colW, boxH, 1.5, 1.5, 'S');
  ctx.doc.setFont('helvetica', 'bold');
  ctx.doc.setFontSize(8);
  ctx.doc.setTextColor(15, 23, 42);
  ctx.doc.text('Oakway Storage / Pointer Group', MARGIN_X + 3, boxY + 5.5);
  ctx.doc.setFont('helvetica', 'normal');
  ctx.doc.setFontSize(8);
  ctx.doc.setTextColor(71, 85, 105);
  ctx.doc.text(`Engineer: ${ticket.loggedBy}`, MARGIN_X + 3, boxY + 11);
  ctx.doc.text(`Director Review: ${MANAGING_DIRECTOR}`, MARGIN_X + 3, boxY + 15.5);
  ctx.doc.text(`Status: ${safeStatus}`, MARGIN_X + 3, boxY + 20);

  const rightX = MARGIN_X + colW + 6;
  ctx.doc.roundedRect(rightX, boxY, colW, boxH, 1.5, 1.5, 'S');
  ctx.doc.setFont('helvetica', 'bold');
  ctx.doc.setFontSize(8);
  ctx.doc.setTextColor(15, 23, 42);
  ctx.doc.text('Client Representative Sign-Off', rightX + 3, boxY + 5.5);

  if (ticket.clientSignOff) {
    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(7.8);
    ctx.doc.setTextColor(51, 65, 85);
    const signerLine = toPdfSafeText(
      `${ticket.clientSignOff.signerName}${ticket.clientSignOff.signerRole ? ` (${ticket.clientSignOff.signerRole})` : ''}`
    );
    ctx.linesLog.push(`Client Sign-Off: ${signerLine}`);
    ctx.doc.text(signerLine, rightX + 3, boxY + 10.5);
    ctx.doc.text(
      `Signed: ${formatUkDateTime(ticket.clientSignOff.signedAt)}`,
      rightX + 3,
      boxY + 14.8
    );
    if (ticket.clientSignOff.signatureDataUrl) {
      tryAddDataUrlImage(
        ctx.doc,
        ticket.clientSignOff.signatureDataUrl,
        rightX + 3,
        boxY + 16.5,
        colW - 6,
        13
      );
    }
  } else {
    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(7.8);
    ctx.doc.setTextColor(100, 116, 139);
    ctx.doc.text('Awaiting on-site client sign-off', rightX + 3, boxY + 12);
    ctx.doc.line(rightX + 3, boxY + 26, rightX + colW - 3, boxY + 26);
    ctx.doc.setFontSize(7);
    ctx.doc.text('Name, Signature & Date', rightX + 3, boxY + 29.5);
  }

  drawPageFooters(ctx, docRef, 'Client-Safe Service Completion Sheet');

  const filename = `Oakway-Service-Sheet-${slugifyFilename(ticket.id).toUpperCase()}-${dateIso}.pdf`;

  return {
    doc: ctx.doc,
    filename,
    plainTextIndex: ctx.linesLog.join('\n'),
  };
}

function triggerPdfBlobDownload(doc: jsPDF, filename: string): void {
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 4000);
}

export function downloadReportPdf(params: ReportPdfParams): { ok: true; filename: string } {
  const { doc, filename } = buildReportPdfDocument(params);
  triggerPdfBlobDownload(doc, filename);
  return { ok: true, filename };
}

export function downloadTicketJobCardPdf(
  ticket: Ticket,
  site: SiteProject | null
): { ok: true; filename: string } {
  const { doc, filename } = buildTicketJobCardPdfDocument(ticket, site);
  triggerPdfBlobDownload(doc, filename);
  return { ok: true, filename };
}
