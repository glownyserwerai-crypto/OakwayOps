import React, { useEffect, useState } from 'react';
import {
  Check,
  Download,
  FolderPlus,
  Lock,
  Printer,
  Share2,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  AuditLogEntry,
  CommissioningItem,
  DailyLogEntry,
  ReportAudienceMode,
  ReportMode,
  ReportSectionConfig,
  SiteProject,
  Ticket,
} from '../../types';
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
} from '../../utils/analytics';
import {
  buildReportShareText,
  formatDocumentRef,
  getClientDependencies,
  getClientSafeStatusLabel,
  getClientSafeTicketSummary,
  getClientSafeTickets,
  getSiteAddressDisplay,
  getSiteClientDisplayName,
  getSiteContactDisplay,
  shareOrCopyText,
  splitBeforeAfterPhotos,
} from '../../utils/clientDocuments';
import { downloadReportPdf } from '../../utils/pdfExport';

interface ReportBuilderProps {
  selectedSite: SiteProject | null;
  sites: SiteProject[];
  tickets: Ticket[];
  commissioningItems: CommissioningItem[];
  dailyLogs: DailyLogEntry[];
  auditLogs: AuditLogEntry[];
  reportNotes: Record<string, string>;
  onUpdateReportNotes: (scopeKey: string, notes: string) => void;
  onOpenCreateFirstSite: () => void;
  onOpenImportSettings: () => void;
}

const REPORT_MODES: { id: ReportMode; label: string; shortLabel: string; subtitle: string; clientSubtitle: string }[] = [
  {
    id: 'automation',
    label: 'Automation & Commissioning Progress Report',
    shortLabel: 'Automation',
    subtitle: 'Technical system baseline covering CODESYS PLC, Hydraulics, Sick Sensors & StoreLogiq WCS',
    clientSubtitle: 'Technical automation progress covering PLC, hydraulics, sensor alignment & WCS integration',
  },
  {
    id: 'executive',
    label: 'Executive Progress & Status Report',
    shortLabel: 'Executive Audit',
    subtitle: 'Board-level RAG readiness, blocker attribution & contractual pushback audit trail',
    clientSubtitle: 'Executive commissioning readiness summary, site milestones & pending coordination items',
  },
  {
    id: 'sat',
    label: 'Site Acceptance Handover (SAT)',
    shortLabel: 'SAT Handover',
    subtitle: 'Formal commissioning verification record and director sign-off certificate',
    clientSubtitle: 'Formal Site Acceptance Test (SAT) verification record and dual handover certificate',
  },
];

const DEFAULT_SECTIONS_BY_MODE: Record<ReportMode, ReportSectionConfig> = {
  automation: {
    executiveSummary: true,
    systemArchitecture: true,
    commissioningMatrix: true,
    blockerAccountability: true,
    pushbackAuditLog: true,
    dailySiteLog: true,
    formalSignOff: true,
  },
  executive: {
    executiveSummary: true,
    systemArchitecture: false,
    commissioningMatrix: false,
    blockerAccountability: true,
    pushbackAuditLog: true,
    dailySiteLog: true,
    formalSignOff: true,
  },
  sat: {
    executiveSummary: true,
    systemArchitecture: true,
    commissioningMatrix: true,
    blockerAccountability: false,
    pushbackAuditLog: true,
    dailySiteLog: false,
    formalSignOff: true,
  },
};

export const ReportBuilder: React.FC<ReportBuilderProps> = ({
  selectedSite,
  sites,
  tickets,
  commissioningItems,
  dailyLogs,
  auditLogs,
  reportNotes,
  onUpdateReportNotes,
  onOpenCreateFirstSite,
  onOpenImportSettings,
}) => {
  const [audience, setAudience] = useState<ReportAudienceMode>('client');
  const [mode, setMode] = useState<ReportMode>('automation');
  const [sections, setSections] = useState<ReportSectionConfig>(
    DEFAULT_SECTIONS_BY_MODE.automation
  );

  const scopeKey = selectedSite ? selectedSite.id : 'all';
  const storedNote = reportNotes[scopeKey] ?? '';
  const [archDraft, setArchDraft] = useState(storedNote);
  const [notesSaved, setNotesSaved] = useState(false);
  const [shareToast, setShareToast] = useState('');

  useEffect(() => {
    setArchDraft(storedNote);
    setNotesSaved(false);
  }, [scopeKey, storedNote]);

  if (sites.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-base font-bold text-slate-900 dark:text-slate-50">
          Client-Ready &amp; Executive Report Builder
        </h1>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Create your first site workstream or import historical project JSON to compile live corporate A4 PDF reports for Oakway Storage / Pointer Group.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={onOpenCreateFirstSite}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-500"
          >
            <FolderPlus className="h-4 w-4 shrink-0" />
            <span>Create First Site / Project</span>
          </button>
          <button
            type="button"
            onClick={onOpenImportSettings}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <Upload className="h-4 w-4 shrink-0" />
            <span>Import Workspace JSON</span>
          </button>
        </div>
      </section>
    );
  }

  const isClientMode = audience === 'client';

  const handleModeChange = (nextMode: ReportMode) => {
    setMode(nextMode);
    setSections(DEFAULT_SECTIONS_BY_MODE[nextMode]);
  };

  const toggleSection = (key: keyof ReportSectionConfig) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSaveArchitecture = () => {
    onUpdateReportNotes(scopeKey, archDraft);
    setNotesSaved(true);
    setTimeout(() => setNotesSaved(false), 2500);
  };

  const scopedTickets = selectedSite
    ? tickets.filter((t) => t.siteId === selectedSite.id)
    : tickets;

  // Hard Audience Sanitisation: Client-Facing exports strictly exclude clientVisible === false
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

  const totalLoggedHours =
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
  const modeMeta = REPORT_MODES.find((m) => m.id === mode)!;
  const siteNameById = new Map(sites.map((s) => [s.id, s.shortName]));
  const reportDate = formatUkDate(new Date().toISOString());
  const docRef = formatDocumentRef('report');

  const sectionToggleOptions: { key: keyof ReportSectionConfig; label: string }[] = [
    { key: 'executiveSummary', label: 'Executive Summary' },
    { key: 'systemArchitecture', label: 'System Architecture Notes' },
    { key: 'commissioningMatrix', label: 'Commissioning Matrix' },
    {
      key: 'blockerAccountability',
      label: isClientMode ? 'Site Dependencies & Actions' : 'Blocker Accountability',
    },
    ...(!isClientMode
      ? [{ key: 'pushbackAuditLog' as const, label: 'Pushback Risk Audit Log' }]
      : []),
    { key: 'dailySiteLog', label: 'Include Daily Site Log Summary' },
    { key: 'formalSignOff', label: 'Formal Sign-Off Block' },
  ];

  const handleShareSummary = async () => {
    const shareText = buildReportShareText({
      audience,
      reportTitle: modeMeta.label,
      selectedSite,
      sites,
      tickets: visibleTickets,
      readiness,
      dailyLogCount: scopedDailyLogs.length,
    });
    const outcome = await shareOrCopyText(`Oakway Report Summary — ${docRef}`, shareText);
    if (outcome === 'copied') {
      setShareToast(
        isClientMode ? 'Copied client-safe update' : 'Copied internal executive brief'
      );
      setTimeout(() => setShareToast(''), 2800);
    } else if (outcome === 'shared') {
      setShareToast('Share sheet opened');
      setTimeout(() => setShareToast(''), 2200);
    }
  };

  const handleDownloadPdf = () => {
    try {
      const { filename } = downloadReportPdf({
        audience,
        mode,
        modeLabel: modeMeta.label,
        modeSubtitle: isClientMode ? modeMeta.clientSubtitle : modeMeta.subtitle,
        sections,
        selectedSite,
        sites,
        tickets,
        commissioningItems,
        dailyLogs,
        auditLogs,
        architectureNotes: archDraft,
      });
      setShareToast(`Downloaded ${filename}`);
      setTimeout(() => setShareToast(''), 3500);
    } catch {
      window.print();
    }
  };

  const clientSafeRagAssessment =
    scopedChecks.length === 0
      ? 'Initial commissioning baseline is currently being established for this workstream.'
      : readiness >= 85 && activeCount === 0
      ? 'Commissioning checks are tracking on schedule towards Site Acceptance Test (SAT) handover.'
      : clientDependencies.length > 0
      ? `Commissioning is progressing steadily with ${clientDependencies.length} pending site or third-party coordination item${clientDependencies.length === 1 ? '' : 's'} tracked below.`
      : 'Commissioning verification and calibration activities are actively in progress.';

  return (
    <div className="space-y-5">
      {/* Builder Controls (Hidden in Print) */}
      <div className="no-print space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        {/* TOP AUDIENCE MODE TOGGLE (Hard Security Boundary) */}
        <div
          className={`rounded-xl border p-3.5 transition-colors ${
            isClientMode
              ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-500/40 dark:bg-emerald-500/10'
              : 'border-amber-300 bg-amber-50/70 dark:border-amber-500/40 dark:bg-amber-500/10'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {isClientMode ? (
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              ) : (
                <Lock className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
              )}
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Report Audience &amp; Sanitisation Mode
              </span>
            </div>
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[10px] font-extrabold tracking-wider uppercase ${
                isClientMode
                  ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                  : 'bg-amber-500 text-slate-950'
              }`}
            >
              {isClientMode ? 'CLIENT SAFE' : 'INTERNAL ONLY'}
            </span>
          </div>

          <div
            role="group"
            aria-label="Report audience mode"
            className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2"
          >
            <button
              type="button"
              onClick={() => setAudience('client')}
              aria-pressed={isClientMode}
              className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition-colors ${
                isClientMode
                  ? 'border-emerald-600 bg-white text-emerald-950 shadow-xs dark:border-emerald-400 dark:bg-slate-900 dark:text-emerald-200'
                  : 'border-slate-200 bg-white/60 text-slate-600 hover:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400'
              }`}
            >
              <span className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>Client-Facing (External Safe)</span>
              </span>
              {isClientMode && <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />}
            </button>

            <button
              type="button"
              onClick={() => setAudience('internal')}
              aria-pressed={!isClientMode}
              className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition-colors ${
                !isClientMode
                  ? 'border-amber-500 bg-white text-amber-950 shadow-xs dark:border-amber-400 dark:bg-slate-900 dark:text-amber-200'
                  : 'border-slate-200 bg-white/60 text-slate-600 hover:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400'
              }`}
            >
              <span className="flex items-center gap-2">
                <Lock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>Internal Executive (Oakway Only)</span>
              </span>
              {!isClientMode && <Check className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />}
            </button>
          </div>

          <p className="mt-2 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
            {isClientMode
              ? 'Automatic sanitisation active: internal Oakway notes, pushback risk flags, hidden tickets, and internal blame labels are completely stripped from preview, PDF export, and share text.'
              : 'Full internal Oakway executive view: includes private engineering notes, hidden tickets, blocker attribution, and contractual pushback audit trail.'}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-50 sm:text-lg">
              1-Click Report Builder &amp; Distribution
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Live document for {selectedSite ? selectedSite.name : 'All Sites Overview'} · prints cleanly to Light Mode A4 PDF
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleShareSummary}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 active:scale-[0.99] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800 sm:flex-none"
            >
              <Share2 className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">Share Summary</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-800 active:scale-[0.99] dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 sm:flex-none"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">Download PDF</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Open system print dialog"
              title="Print"
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 active:scale-[0.99] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Printer className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Print</span>
            </button>
          </div>
        </div>

        {shareToast && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
          >
            <Check className="h-4 w-4 shrink-0" />
            <span>{shareToast}</span>
          </div>
        )}

        {/* Report Mode Segmented Control */}
        <div>
          <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Report Type
          </span>
          <div
            role="group"
            aria-label="Report mode selector"
            className="mt-1.5 grid grid-cols-1 gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950 sm:grid-cols-3"
          >
            {REPORT_MODES.map((item) => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleModeChange(item.id)}
                  aria-pressed={active}
                  className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <span className="sm:hidden">{item.label}</span>
                  <span className="hidden sm:inline">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Customisable Section Toggles */}
        <div>
          <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Customise Included Sections
          </span>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {sectionToggleOptions.map(({ key, label }) => {
              const enabled = sections[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleSection(key)}
                  aria-pressed={enabled}
                  className={`flex min-h-[40px] items-center justify-between gap-2 rounded-xl border px-3 text-left text-xs font-medium transition-colors ${
                    enabled
                      ? 'border-sky-500/50 bg-sky-50 text-sky-900 dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-200'
                      : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
                  }`}
                >
                  <span className="truncate">{label}</span>
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      enabled
                        ? 'border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {enabled && <Check className="h-3 w-3" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Editable System Architecture & Automation Notes */}
        {sections.systemArchitecture && (
          <div className="border-t border-slate-200 pt-3.5 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="arch-notes-editor"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Edit System Architecture &amp; Automation Notes (
                {selectedSite ? selectedSite.shortName : 'Portfolio'})
              </label>
              <div className="flex items-center gap-2">
                {notesSaved && (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Saved
                  </span>
                )}
                {archDraft !== storedNote && (
                  <button
                    type="button"
                    onClick={handleSaveArchitecture}
                    className="min-h-[34px] rounded-lg bg-sky-600 px-3 text-xs font-semibold text-white hover:bg-sky-500"
                  >
                    Save Notes
                  </button>
                )}
              </div>
            </div>
            <textarea
              id="arch-notes-editor"
              rows={4}
              value={archDraft}
              onChange={(e) => setArchDraft(e.target.value)}
              placeholder="Enter CODESYS PLC architecture, hydraulic manifold specs, Sick laser / encoder positioning, and StoreLogiq WCS integration notes..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        )}
      </div>

      {/* Live Corporate A4 Report Preview (Always Light Mode for Executive Print Clarity) */}
      <article
        data-testid="report-preview-surface"
        data-audience={audience}
        className="print-report-surface mx-auto rounded-2xl border border-slate-300 bg-white p-5 text-slate-900 shadow-sm dark:border-slate-700 sm:p-8"
      >
        {/* Corporate Header */}
        <header className="print-break-avoid flex flex-col justify-between gap-4 border-b-2 border-slate-900 pb-5 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-xs font-extrabold tracking-widest text-slate-700 uppercase">
                OAKWAY STORAGE | POINTER GROUP
              </span>
              {!isClientMode && (
                <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900 uppercase">
                  Internal Only
                </span>
              )}
            </div>
            <h2 className="mt-1.5 font-display text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
              {modeMeta.label}
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              {isClientMode ? modeMeta.clientSubtitle : modeMeta.subtitle}
            </p>
          </div>
          <div className="shrink-0 text-left font-mono text-xs text-slate-600 sm:text-right">
            <div className="font-bold text-slate-950">Document Ref: {docRef}</div>
            <div>Issue Date: {reportDate}</div>
            <div>{selectedSite ? selectedSite.shortName : 'Portfolio Consolidation'}</div>
          </div>
        </header>

        {/* Formal Document Control Block */}
        <section
          aria-label="Document Control Block"
          className="print-break-avoid mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-4"
        >
          <div>
            <div className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
              Document Ref
            </div>
            <div className="mt-0.5 font-mono font-semibold text-slate-900">{docRef}</div>
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
              Report Type
            </div>
            <div className="mt-0.5 font-semibold text-slate-900">{modeMeta.shortLabel}</div>
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
              Issue Date
            </div>
            <div className="mt-0.5 font-semibold text-slate-900">{reportDate}</div>
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
              Client / Site
            </div>
            <div className="mt-0.5 font-semibold text-slate-900">
              {selectedSite
                ? `${getSiteClientDisplayName(selectedSite)} · ${selectedSite.shortName}`
                : `${sites.length} Active Site${sites.length === 1 ? '' : 's'}`}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
              Site Address
            </div>
            <div className="mt-0.5 font-semibold text-slate-900">
              {getSiteAddressDisplay(selectedSite)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
              Site Contact
            </div>
            <div className="mt-0.5 font-semibold text-slate-900">
              {getSiteContactDisplay(selectedSite)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
              Prepared By
            </div>
            <div className="mt-0.5 font-semibold text-slate-900">Kamil Kopec</div>
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
              Approved By
            </div>
            <div className="mt-0.5 font-semibold text-slate-900">
              Alvin Clarke (Managing Director)
            </div>
          </div>
        </section>

        {/* Section 1: Executive Summary */}
        {sections.executiveSummary && (
          <section className="print-break-avoid mt-6 space-y-3">
            <h3 className="border-b border-slate-200 pb-1.5 font-display text-sm font-bold text-slate-950">
              01. Executive Summary &amp; Programme Status
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-[11px] text-slate-500">Programme Status</div>
                <div
                  className={`mt-1 font-display text-base font-bold ${
                    rag.status === 'Green'
                      ? 'text-emerald-700'
                      : rag.status === 'Amber'
                      ? 'text-amber-700'
                      : 'text-rose-700'
                  }`}
                >
                  {rag.status}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-[11px] text-slate-500">Commissioning Readiness</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-950">
                  {readiness}%
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-[11px] text-slate-500">
                  {isClientMode ? 'Verified Checks' : 'Active / External Blockers'}
                </div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-950">
                  {isClientMode
                    ? `${verifiedChecksCount} / ${scopedChecks.length}`
                    : `${activeCount} / ${externalCount}`}
                </div>
              </div>
              {isClientMode ? (
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="text-[11px] text-slate-500">Active Service Items</div>
                  <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-950">
                    {activeCount}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="text-[11px] text-slate-500">Pushback Risk Flags</div>
                  <div className="mt-1 font-mono text-base font-bold tabular-nums text-rose-700">
                    {pushbackTickets.filter(isActiveTicket).length}
                  </div>
                </div>
              )}
            </div>
            <p className="text-xs leading-relaxed text-slate-700">
              <strong>Assessment:</strong>{' '}
              {isClientMode ? clientSafeRagAssessment : rag.reason} Domain verification progress across{' '}
              {domainReadiness.map((d) => `${d.domain} (${d.readiness}%)`).join(', ')}.
            </p>
          </section>
        )}

        {/* Section 2: System Architecture & Automation Notes */}
        {sections.systemArchitecture && (
          <section className="print-break-avoid mt-6 space-y-2.5">
            <h3 className="border-b border-slate-200 pb-1.5 font-display text-sm font-bold text-slate-950">
              02. System Architecture &amp; Technical Overview
            </h3>
            <div className="whitespace-pre-line rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-800">
              {archDraft.trim() || 'No system architecture notes recorded yet.'}
            </div>
          </section>
        )}

        {/* Section 3: Commissioning Matrix */}
        {sections.commissioningMatrix && (
          <section className="mt-6 space-y-2.5">
            <h3 className="border-b border-slate-200 pb-1.5 font-display text-sm font-bold text-slate-950">
              03. Commissioning Verification Matrix ({scopedChecks.length} Check
              {scopedChecks.length === 1 ? '' : 's'})
            </h3>
            {scopedChecks.length === 0 ? (
              <p className="text-xs text-slate-600">
                No commissioning checks recorded for this reporting scope yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-300 bg-slate-100 text-[11px] font-semibold text-slate-700">
                      <th className="px-2.5 py-2">Domain</th>
                      <th className="px-2.5 py-2">Verification Check &amp; Spec</th>
                      <th className="px-2.5 py-2">Status</th>
                      <th className="px-2.5 py-2">Verified By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {scopedChecks.map((check) => (
                      <tr key={check.id} className="print-break-avoid">
                        <td className="px-2.5 py-2 align-top font-medium whitespace-nowrap text-slate-700">
                          {check.domain}
                        </td>
                        <td className="px-2.5 py-2 align-top">
                          <div className="font-semibold text-slate-900">{check.item}</div>
                          <div className="text-[11px] text-slate-600">{check.targetSpec}</div>
                        </td>
                        <td className="px-2.5 py-2 align-top font-semibold whitespace-nowrap text-slate-900">
                          {check.status}
                        </td>
                        <td className="px-2.5 py-2 align-top whitespace-nowrap text-slate-600">
                          {check.verifiedBy || 'Pending'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Section 4: Client-Safe Project Works & Photographic Evidence OR Internal Blocker Accountability */}
        {isClientMode ? (
          <>
            {/* Client-Safe Works & Before/After Evidence */}
            <section className="mt-6 space-y-3">
              <h3 className="border-b border-slate-200 pb-1.5 font-display text-sm font-bold text-slate-950">
                04. Project Works &amp; Verification Summary ({visibleTickets.length} Item
                {visibleTickets.length === 1 ? '' : 's'})
              </h3>
              {visibleTickets.length === 0 ? (
                <p className="text-xs text-slate-600">
                  No client-reportable work items logged for this reporting scope yet.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {visibleTickets.map((ticket) => {
                    const { before, after, hasPair } = splitBeforeAfterPhotos(
                      ticket.evidencePhotos
                    );
                    const safeStatus = getClientSafeStatusLabel(ticket.status);
                    const safeSummary = getClientSafeTicketSummary(ticket);
                    return (
                      <div
                        key={ticket.id}
                        className="print-break-avoid rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-bold text-slate-900">
                            {ticket.id} — {ticket.title}
                          </span>
                          <span className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-800">
                            {safeStatus}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {ticket.domain}
                          {!selectedSite && ` · ${siteNameById.get(ticket.siteId) ?? 'Site'}`} · Updated{' '}
                          {formatUkDate(ticket.updatedAt)}
                        </div>
                        <p className="mt-2 whitespace-pre-line leading-relaxed text-slate-700">
                          {safeSummary}
                        </p>

                        {/* Side-by-Side Before / After Photo Pair when present */}
                        {(ticket.evidencePhotos ?? []).length > 0 && (
                          <div className="mt-3 border-t border-slate-200 pt-2.5">
                            {hasPair ? (
                              <div className="grid grid-cols-2 gap-2.5">
                                <figure className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                                  <img
                                    src={before[0].dataUrl}
                                    alt={before[0].caption || 'Before / Issue'}
                                    className="h-32 w-full object-cover"
                                  />
                                  <figcaption className="px-2 py-1 text-[10px] text-slate-600">
                                    <strong className="text-amber-800">Before / Issue:</strong>{' '}
                                    {before[0].caption || formatUkDate(before[0].timestamp)}
                                  </figcaption>
                                </figure>
                                <figure className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                                  <img
                                    src={after[0].dataUrl}
                                    alt={after[0].caption || 'After / Verified'}
                                    className="h-32 w-full object-cover"
                                  />
                                  <figcaption className="px-2 py-1 text-[10px] text-slate-600">
                                    <strong className="text-emerald-800">After / Verified:</strong>{' '}
                                    {after[0].caption || formatUkDate(after[0].timestamp)}
                                  </figcaption>
                                </figure>
                              </div>
                            ) : (
                              <div className="grid grid-cols-2 gap-2.5">
                                {ticket.evidencePhotos.slice(0, 2).map((photo) => (
                                  <figure
                                    key={photo.id}
                                    className="overflow-hidden rounded-lg border border-slate-200 bg-white"
                                  >
                                    <img
                                      src={photo.dataUrl}
                                      alt={photo.caption || photo.tag}
                                      className="h-32 w-full object-cover"
                                    />
                                    <figcaption className="px-2 py-1 text-[10px] text-slate-600">
                                      <strong>{photo.tag}:</strong>{' '}
                                      {photo.caption || formatUkDate(photo.timestamp)}
                                    </figcaption>
                                  </figure>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {ticket.clientSignOff && (
                          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 px-2.5 py-1.5 text-[11px] text-emerald-900">
                            <span>
                              On-Site Sign-Off: <strong>{ticket.clientSignOff.signerName}</strong>
                              {ticket.clientSignOff.signerRole
                                ? ` (${ticket.clientSignOff.signerRole})`
                                : ''}
                            </span>
                            <span className="font-mono text-[10px]">
                              {formatUkDateTime(ticket.clientSignOff.signedAt)}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Diplomatic Section: Site Dependencies & Pending Client Actions */}
            {sections.blockerAccountability && (
              <section className="print-break-avoid mt-6 space-y-2.5">
                <h3 className="border-b border-slate-200 pb-1.5 font-display text-sm font-bold text-slate-950">
                  05. Site Dependencies &amp; Pending Client Actions
                </h3>
                {clientDependencies.length === 0 ? (
                  <p className="text-xs text-slate-600">
                    No outstanding site access or external coordination dependencies currently recorded.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {clientDependencies.map((dep) => (
                      <div
                        key={dep.ticketId}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {dep.ticketId} — {dep.title}
                          </span>
                          <span className="rounded bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-800">
                            {dep.dependencyCategory}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-600">{dep.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        ) : (
          <>
            {/* Internal Section 4: Blocker Accountability */}
            {sections.blockerAccountability && (
              <section className="print-break-avoid mt-6 space-y-2.5">
                <h3 className="border-b border-slate-200 pb-1.5 font-display text-sm font-bold text-slate-950">
                  04. Blocker Ownership &amp; Accountability Attribution (Internal)
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {blockerBreakdown.map((item) => (
                    <div
                      key={item.owner}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{item.owner}</div>
                        <div className="text-[11px] text-slate-500">
                          {item.blockedCount} blocked · {item.pushbackCount} pushback risk
                        </div>
                      </div>
                      <div className="font-mono font-bold tabular-nums text-slate-900">
                        {item.count} ({item.percentage}%)
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Internal Section 5: Pushback Risk & Contractual Audit Log */}
            {sections.pushbackAuditLog && (
              <section className="mt-6 space-y-2.5">
                <h3 className="border-b border-slate-200 pb-1.5 font-display text-sm font-bold text-slate-950">
                  05. Pushback Risk &amp; Contractual Audit Log (Internal Only)
                </h3>
                {pushbackTickets.length === 0 ? (
                  <p className="text-xs text-slate-600">
                    No pushback risk tickets recorded for this reporting scope.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {pushbackTickets.map((ticket) => {
                      const latestAudit = getTicketAuditLogs(auditLogs, ticket.id)[0];
                      return (
                        <div
                          key={ticket.id}
                          className="print-break-avoid rounded-lg border border-rose-200 bg-rose-50/40 p-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono font-bold text-rose-800">
                              {ticket.id} — {ticket.title}
                              {!ticket.clientVisible && ' [HIDDEN FROM CLIENT]'}
                            </span>
                            <span className="font-semibold text-slate-700">
                              Owner: {ticket.blockerOwner} · {ticket.status}
                            </span>
                          </div>
                          {!selectedSite && (
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              Site: {siteNameById.get(ticket.siteId)}
                            </div>
                          )}
                          {ticket.internalNotes && (
                            <p className="mt-1.5 rounded border border-amber-200 bg-amber-50/80 px-2.5 py-1.5 text-slate-800">
                              <strong>Internal Notes:</strong> {ticket.internalNotes}
                            </p>
                          )}
                          {ticket.externalReference && (
                            <div className="mt-1 text-[11px] text-slate-600">
                              External / On-Site Ref: {ticket.externalReference}
                            </div>
                          )}
                          <p className="mt-1.5 text-slate-700">
                            <strong>Root Cause:</strong> {ticket.rootCause || ticket.description}
                          </p>
                          <p className="mt-1 text-slate-700">
                            <strong>Mitigation / Evidence:</strong>{' '}
                            {ticket.correctiveAction || 'Under active review'}
                          </p>
                          <div className="mt-2 border-t border-rose-200/70 pt-1.5 font-mono text-[10px] text-slate-600">
                            Latest audit entry:{' '}
                            {latestAudit
                              ? `${formatUkDateTime(latestAudit.timestamp)} — ${latestAudit.actor}: ${latestAudit.action}`
                              : 'Recorded'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </>
        )}

        {/* Section 6: Daily Site Log Summary */}
        {sections.dailySiteLog && (
          <section className="mt-6 space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-1.5">
              <h3 className="font-display text-sm font-bold text-slate-950">
                06. Daily Site Log Summary ({scopedDailyLogs.length} Entr
                {scopedDailyLogs.length === 1 ? 'y' : 'ies'})
              </h3>
              {totalLoggedHours > 0 && (
                <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-600">
                  Total Logged: {totalLoggedHours}h
                </span>
              )}
            </div>
            {scopedDailyLogs.length === 0 ? (
              <p className="text-xs text-slate-600">
                No daily site logs recorded for this reporting scope yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-300 bg-slate-100 text-[11px] font-semibold text-slate-700">
                      <th className="px-2.5 py-2 whitespace-nowrap">Date</th>
                      {!selectedSite && <th className="px-2.5 py-2 whitespace-nowrap">Site</th>}
                      <th className="px-2.5 py-2 whitespace-nowrap">Category</th>
                      <th className="px-2.5 py-2 whitespace-nowrap">Hours</th>
                      <th className="px-2.5 py-2">Work Summary &amp; Next Steps</th>
                      <th className="px-2.5 py-2 whitespace-nowrap">Logged By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {scopedDailyLogs.map((log) => (
                      <tr key={log.id} className="print-break-avoid">
                        <td className="px-2.5 py-2 align-top font-mono text-[11px] whitespace-nowrap text-slate-700">
                          <div>{formatIsoDateUk(log.date)}</div>
                          <div className="text-[10px] text-slate-500">{log.id}</div>
                        </td>
                        {!selectedSite && (
                          <td className="px-2.5 py-2 align-top font-medium whitespace-nowrap text-slate-700">
                            {siteNameById.get(log.siteId) ?? 'Site'}
                          </td>
                        )}
                        <td className="px-2.5 py-2 align-top font-medium whitespace-nowrap text-slate-800">
                          {log.category}
                        </td>
                        <td className="px-2.5 py-2 align-top font-mono tabular-nums whitespace-nowrap text-slate-700">
                          {typeof log.hoursSpent === 'number' && log.hoursSpent > 0
                            ? `${log.hoursSpent}h`
                            : '—'}
                        </td>
                        <td className="px-2.5 py-2 align-top">
                          <div className="text-slate-900">{log.summary}</div>
                          {log.nextSteps && (
                            <div className="mt-1 text-[11px] text-slate-600">
                              <strong>Next steps:</strong> {log.nextSteps}
                            </div>
                          )}
                        </td>
                        <td className="px-2.5 py-2 align-top whitespace-nowrap text-slate-600">
                          {log.loggedBy}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Section 7: Formal Client & Oakway Dual Sign-Off Block */}
        {sections.formalSignOff && (
          <section className="print-break-avoid mt-8 border-t-2 border-slate-900 pt-5">
            <h3 className="font-display text-xs font-bold tracking-wider text-slate-600 uppercase">
              {isClientMode
                ? 'Client & Oakway Formal Dual Sign-Off'
                : 'Formal Programme Sign-Off'}
            </h3>
            <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
              {isClientMode ? (
                <>
                  {/* Client Representative Sign-Off */}
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Client Representative Acceptance
                    </div>
                    <div className="text-xs text-slate-700">
                      Organisation: <strong>{getSiteClientDisplayName(selectedSite)}</strong>
                    </div>
                    <div className="pt-1">
                      <div className="text-[11px] text-slate-500">Name &amp; Title</div>
                      <div className="mt-4 border-b border-slate-400" />
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Signature</div>
                      <div className="mt-6 border-b border-slate-400" />
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">
                      Date: ______________________
                    </div>
                  </div>

                  {/* Oakway Storage Sign-Off */}
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Oakway Storage / Pointer Group
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Prepared &amp; Verified By</div>
                      <div className="font-display text-sm font-bold text-slate-950">
                        Kamil Kopec
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Field Engineering &amp; Automation
                      </div>
                    </div>
                    <div className="border-t border-slate-200 pt-2.5">
                      <div className="text-[11px] text-slate-500">Approved By</div>
                      <div className="font-display text-sm font-bold text-slate-950">
                        Alvin Clarke
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Managing Director · Oakway Storage / Pointer Group
                      </div>
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">
                      Issue Date: {reportDate} · Ref: {docRef}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-3">
                    <div className="text-xs text-slate-500">Prepared &amp; Verified By</div>
                    <div className="border-b border-slate-400 pb-1 font-display text-sm font-bold text-slate-950">
                      Kamil Kopec
                    </div>
                    <div className="text-xs text-slate-600">
                      Field Engineering &amp; Automation · Oakway Storage
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">Date: {reportDate}</div>
                  </div>

                  <div className="space-y-3">
                    <div className="text-xs text-slate-500">Approved By</div>
                    <div className="border-b border-slate-400 pb-1 font-display text-sm font-bold text-slate-950">
                      Alvin Clarke
                    </div>
                    <div className="text-xs text-slate-600">
                      Managing Director · Oakway Storage / Pointer Group
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">
                      Sign-Off Date: ______________________
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>
        )}

        {/* Corporate Confidential Print Footer */}
        <footer className="print-footer-confidential mt-8 border-t border-slate-200 pt-3 text-center text-[10px] text-slate-500">
          {isClientMode
            ? 'Oakway Storage / Pointer Group — Client Project Documentation | Strictly Confidential'
            : 'Oakway Storage / Pointer Group — Internal Executive Documentation | Not For External Distribution'}
        </footer>
      </article>
    </div>
  );
};
