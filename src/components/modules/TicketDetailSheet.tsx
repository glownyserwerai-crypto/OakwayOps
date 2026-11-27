import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Eye,
  EyeOff,
  FileDown,
  History,
  Lock,
  MessageSquare,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  AuditLogEntry,
  BLOCKER_OWNERS,
  BlockerOwner,
  EVIDENCE_PHOTO_TAGS,
  EvidencePhotoTag,
  MANAGING_DIRECTOR,
  RoleView,
  SYSTEM_ACTORS,
  SiteProject,
  SystemActor,
  TICKET_STATUSES,
  Ticket,
  TicketPriority,
  TicketStatus,
} from '../../types';
import { formatUkDateTime, getTicketAuditLogs } from '../../utils/analytics';
import {
  buildClientTicketShareText,
  formatDocumentRef,
  shareOrCopyText,
  splitBeforeAfterPhotos,
} from '../../utils/clientDocuments';
import { BottomSheet } from '../ui/BottomSheet';
import { SignaturePad } from '../ui/SignaturePad';
import { PriorityText, TicketStatusBadge } from '../ui/StatusIndicators';

interface TicketDetailSheetProps {
  ticket: Ticket | null;
  site: SiteProject | null;
  auditLogs: AuditLogEntry[];
  roleView: RoleView;
  onClose: () => void;
  onUpdateTicket: (
    ticketId: string,
    patch: Partial<
      Pick<
        Ticket,
        | 'status'
        | 'priority'
        | 'blockerOwner'
        | 'assignee'
        | 'externalReference'
        | 'pushbackRisk'
        | 'clientVisible'
        | 'clientSummary'
        | 'internalNotes'
        | 'description'
        | 'rootCause'
        | 'correctiveAction'
      >
    >
  ) => void;
  onAddNote: (ticketId: string, note: string) => void;
  onAddEvidencePhoto: (
    ticketId: string,
    photo: { dataUrl: string; tag: EvidencePhotoTag; caption?: string }
  ) => void;
  onRemoveEvidencePhoto: (ticketId: string, photoId: string) => void;
  onSaveClientSignOff: (
    ticketId: string,
    signOff: { signerName: string; signerRole?: string; signatureDataUrl: string }
  ) => void;
  onClearClientSignOff: (ticketId: string) => void;
  onOpenJobCard: () => void;
}

const PRIORITIES: TicketPriority[] = ['Critical', 'High', 'Medium', 'Low'];

export const TicketDetailSheet: React.FC<TicketDetailSheetProps> = ({
  ticket,
  site,
  auditLogs,
  roleView,
  onClose,
  onUpdateTicket,
  onAddNote,
  onAddEvidencePhoto,
  onRemoveEvidencePhoto,
  onSaveClientSignOff,
  onClearClientSignOff,
  onOpenJobCard,
}) => {
  const [clientSummary, setClientSummary] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [correctiveAction, setCorrectiveAction] = useState('');
  const [externalReference, setExternalReference] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [photoTag, setPhotoTag] = useState<EvidencePhotoTag>('Before / Issue');
  const [photoCaption, setPhotoCaption] = useState('');
  const [clientSavedNotice, setClientSavedNotice] = useState('');
  const [internalSavedNotice, setInternalSavedNotice] = useState('');
  const [shareToast, setShareToast] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ticket) {
      setClientSummary(ticket.clientSummary || ticket.description || '');
      setInternalNotes(ticket.internalNotes || '');
      setRootCause(ticket.rootCause);
      setCorrectiveAction(ticket.correctiveAction);
      setExternalReference(ticket.externalReference);
      setNoteInput('');
      setPhotoCaption('');
      setClientSavedNotice('');
      setInternalSavedNotice('');
      setShareToast('');
    }
  }, [ticket]);

  if (!ticket) return null;

  const siteName = site?.shortName ?? 'Site';
  const ticketAuditEntries = getTicketAuditLogs(auditLogs, ticket.id);
  const evidencePhotos = ticket.evidencePhotos ?? [];
  const { before, after, hasPair } = splitBeforeAfterPhotos(evidencePhotos);

  const clientSummaryDirty = clientSummary !== (ticket.clientSummary || ticket.description || '');
  const internalDirty =
    internalNotes !== (ticket.internalNotes || '') ||
    rootCause !== ticket.rootCause ||
    correctiveAction !== ticket.correctiveAction ||
    externalReference !== ticket.externalReference;

  const handleSaveClientSummary = () => {
    onUpdateTicket(ticket.id, {
      clientSummary: clientSummary.trim(),
      description: clientSummary.trim() || ticket.description,
    });
    setClientSavedNotice('Client-facing summary saved.');
    setTimeout(() => setClientSavedNotice(''), 2800);
  };

  const handleSaveInternalFields = () => {
    onUpdateTicket(ticket.id, {
      internalNotes,
      rootCause,
      correctiveAction,
      externalReference,
    });
    setInternalSavedNotice('Internal Oakway notes saved to audit trail.');
    setTimeout(() => setInternalSavedNotice(''), 3000);
  };

  const handleAddNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    onAddNote(ticket.id, noteInput.trim());
    setNoteInput('');
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onAddEvidencePhoto(ticket.id, {
          dataUrl: reader.result,
          tag: photoTag,
          caption: photoCaption.trim() || undefined,
        });
        setPhotoCaption('');
      }
      if (photoInputRef.current) photoInputRef.current.value = '';
    };
    reader.readAsDataURL(file);
  };

  const handleShareClientUpdate = async () => {
    const text = buildClientTicketShareText(ticket, site);
    const ref = formatDocumentRef('job', ticket.id);
    const outcome = await shareOrCopyText(`Oakway Service Update — ${ref}`, text);
    if (outcome === 'copied') {
      setShareToast('Copied client-safe update');
      setTimeout(() => setShareToast(''), 2800);
    } else if (outcome === 'shared') {
      setShareToast('Client-safe share opened');
      setTimeout(() => setShareToast(''), 2200);
    }
  };

  return (
    <BottomSheet
      open={Boolean(ticket)}
      onClose={onClose}
      title={`${ticket.id} · ${ticket.title}`}
      subtitle={`${siteName} · ${ticket.domain}`}
      desktopWidthClass="lg:max-w-2xl"
    >
      <div className="space-y-5">
        {/* Client-Ready Distribution Actions (1-Tap Job Card & Mobile Share) */}
        <div className="space-y-2 rounded-xl border border-sky-200/80 bg-sky-50/50 p-3 dark:border-sky-500/30 dark:bg-sky-500/10">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={onOpenJobCard}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 active:scale-[0.99] dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
            >
              <FileDown className="h-4 w-4 shrink-0" />
              <span>Export Client Job Card (PDF)</span>
            </button>
            <button
              type="button"
              onClick={handleShareClientUpdate}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 active:scale-[0.99] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Share2 className="h-4 w-4 shrink-0" />
              <span>Share Client Update</span>
            </button>
          </div>
          {shareToast && (
            <div
              role="status"
              className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{shareToast}</span>
            </div>
          )}
        </div>

        {/* Status & Governance Summary */}
        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <TicketStatusBadge status={ticket.status} />
              <PriorityText priority={ticket.priority} />
              <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                · Updated {formatUkDateTime(ticket.updatedAt)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-200 pt-2 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <span>
              Logged By:{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                {ticket.loggedBy}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Review / Sign-Off:{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                {ticket.reviewSignOffBy || MANAGING_DIRECTOR}
              </strong>
              {ticket.signedOffAt && ` (${formatUkDateTime(ticket.signedOffAt)})`}
            </span>
          </div>
        </div>

        {/* Quick Status Switcher */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Quick Status &amp; Sign-Off
            </span>
            {roleView === 'md' && ticket.status !== 'Signed Off' && (
              <button
                type="button"
                onClick={() => onUpdateTicket(ticket.id, { status: 'Signed Off' })}
                className="min-h-[32px] rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                MD 1-Tap Sign Off
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {TICKET_STATUSES.map((st) => {
              const active = ticket.status === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => onUpdateTicket(ticket.id, { status: st as TicketStatus })}
                  aria-pressed={active}
                  className={`min-h-[42px] rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-sky-500 bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {st === 'Blocked / Pending External' ? 'Blocked (External)' : st}
                </button>
              );
            })}
          </div>
        </div>

        {/* Accountability & Assignment Controls (Strictly Kamil Kopec & Alvin Clarke) */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="detail-blocker-owner" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Blocker Owner
            </label>
            <select
              id="detail-blocker-owner"
              value={ticket.blockerOwner}
              onChange={(e) =>
                onUpdateTicket(ticket.id, { blockerOwner: e.target.value as BlockerOwner })
              }
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {BLOCKER_OWNERS.map((owner) => (
                <option key={owner} value={owner}>
                  {owner}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="detail-assignee" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Owner / Assignee
            </label>
            <select
              id="detail-assignee"
              value={ticket.assignee}
              onChange={(e) =>
                onUpdateTicket(ticket.id, { assignee: e.target.value as SystemActor })
              }
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {SYSTEM_ACTORS.map((person) => (
                <option key={person} value={person}>
                  {person}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="detail-priority" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Priority
            </label>
            <select
              id="detail-priority"
              value={ticket.priority}
              onChange={(e) =>
                onUpdateTicket(ticket.id, { priority: e.target.value as TicketPriority })
              }
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* DUAL-LAYER EDITOR — LAYER 1: Client-Facing Summary */}
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-500/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                Client-Facing Summary
              </h3>
              <span className="rounded bg-emerald-200/70 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-900 uppercase dark:bg-emerald-500/20 dark:text-emerald-300">
                Client Safe
              </span>
            </div>

            <button
              type="button"
              onClick={() =>
                onUpdateTicket(ticket.id, { clientVisible: !ticket.clientVisible })
              }
              aria-pressed={ticket.clientVisible}
              className={`flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                ticket.clientVisible
                  ? 'border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-200'
                  : 'border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
              }`}
            >
              {ticket.clientVisible ? (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>Visible in Client Reports</span>
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>Hidden from Client Reports</span>
                </>
              )}
            </button>
          </div>

          <div>
            <label htmlFor="detail-client-summary" className="sr-only">
              Client-Facing Summary
            </label>
            <textarea
              id="detail-client-summary"
              rows={3}
              value={clientSummary}
              onChange={(e) => setClientSummary(e.target.value)}
              placeholder="Write a clean, external-ready description of the issue and work completed..."
              className="w-full rounded-xl border border-emerald-200 bg-white p-3 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-emerald-500/30 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {(clientSummaryDirty || clientSavedNotice) && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {clientSavedNotice}
              </span>
              {clientSummaryDirty && (
                <button
                  type="button"
                  onClick={handleSaveClientSummary}
                  className="min-h-[36px] rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Save Client Summary
                </button>
              )}
            </div>
          )}
        </div>

        {/* DUAL-LAYER EDITOR — LAYER 2: Internal Oakway Only */}
        <div className="space-y-3 rounded-xl border border-amber-300/75 bg-amber-50/50 p-3.5 dark:border-amber-500/30 dark:bg-amber-500/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
              <h3 className="text-xs font-bold text-amber-950 dark:text-amber-200">
                Internal Oakway Only
              </h3>
              <span className="rounded bg-amber-200/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-900 uppercase dark:bg-amber-500/20 dark:text-amber-300">
                Never in Client Exports
              </span>
            </div>

            <button
              type="button"
              onClick={() => onUpdateTicket(ticket.id, { pushbackRisk: !ticket.pushbackRisk })}
              aria-pressed={ticket.pushbackRisk}
              className={`flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                ticket.pushbackRisk
                  ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/20 dark:text-rose-200'
                  : 'border-amber-300/80 bg-white text-slate-700 hover:bg-amber-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {ticket.pushbackRisk ? (
                <>
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  <span>High Pushback Risk</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>Flag Pushback Risk</span>
                </>
              )}
            </button>
          </div>

          <div>
            <label htmlFor="detail-internal-notes" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Internal Oakway Notes (Private Context / Pushback Details)
            </label>
            <textarea
              id="detail-internal-notes"
              rows={2}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Private Oakway notes, commercial/contractual context, or internal engineering remarks..."
              className="mt-1 w-full rounded-xl border border-amber-300/80 bg-white p-3 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none dark:border-amber-500/30 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="detail-ext-ref" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              External / On-Site Reference (Optional)
            </label>
            <input
              id="detail-ext-ref"
              type="text"
              value={externalReference}
              onChange={(e) => setExternalReference(e.target.value)}
              placeholder="Note third-party vendor ticket ID, contractor, or on-site contact reference if applicable..."
              className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="detail-root-cause" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Root Cause Analysis
            </label>
            <textarea
              id="detail-root-cause"
              rows={2}
              value={rootCause}
              onChange={(e) => setRootCause(e.target.value)}
              placeholder="Document technical root cause (PLC log, sensor fault, network timeout, site delay)..."
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="detail-corrective-action" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Corrective Action &amp; Mitigation
            </label>
            <textarea
              id="detail-corrective-action"
              rows={2}
              value={correctiveAction}
              onChange={(e) => setCorrectiveAction(e.target.value)}
              placeholder="Specify field calibration steps, vendor ticket reference, or acceptance criteria..."
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {(internalDirty || internalSavedNotice) && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {internalSavedNotice}
              </span>
              {internalDirty && (
                <button
                  type="button"
                  onClick={handleSaveInternalFields}
                  className="min-h-[38px] rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
                >
                  Save Internal Notes
                </button>
              )}
            </div>
          )}
        </div>

        {/* Structured Before / After Evidence Photo Upload */}
        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Before / After Evidence Photos ({evidencePhotos.length})
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Included in Client Job Cards &amp; Reports
            </span>
          </div>

          {/* Photo Tag Selector & Caption Input */}
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Evidence photo tag">
              {EVIDENCE_PHOTO_TAGS.map((tag) => {
                const active = photoTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setPhotoTag(tag)}
                    aria-pressed={active}
                    className={`min-h-[40px] rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                      active
                        ? tag === 'Before / Issue'
                          ? 'border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-500/60 dark:bg-amber-500/20 dark:text-amber-200'
                          : 'border-emerald-400 bg-emerald-100 text-emerald-950 dark:border-emerald-500/60 dark:bg-emerald-500/20 dark:text-emerald-200'
                        : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor="evidence-photo-caption" className="sr-only">
                Optional photo caption
              </label>
              <input
                id="evidence-photo-caption"
                type="text"
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
                placeholder="Optional caption (e.g. Bay 4 encoder misaligned / post-calibration check)"
                className="min-h-[42px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoUpload}
                aria-label="Upload evidence photo"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Attach {photoTag === 'Before / Issue' ? 'Before' : 'After'} Photo</span>
              </button>
            </div>
          </div>

          {evidencePhotos.length > 0 ? (
            hasPair ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="before-after-grid">
                <div className="space-y-2">
                  <div className="text-[11px] font-bold tracking-wide text-amber-700 uppercase dark:text-amber-400">
                    Before / Issue ({before.length})
                  </div>
                  {before.map((photo) => (
                    <figure
                      key={photo.id}
                      className="overflow-hidden rounded-xl border border-amber-200 bg-slate-50 dark:border-amber-500/30 dark:bg-slate-950"
                    >
                      <img
                        src={photo.dataUrl}
                        alt={photo.caption || 'Before / Issue evidence'}
                        className="h-32 w-full object-cover"
                      />
                      <figcaption className="flex items-start justify-between gap-2 px-2.5 py-2 text-[11px]">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-800 dark:text-slate-200">
                            {photo.caption || 'Before / Issue'}
                          </div>
                          <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            {formatUkDateTime(photo.timestamp)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveEvidencePhoto(ticket.id, photo.id)}
                          aria-label="Remove photo"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </figcaption>
                    </figure>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-bold tracking-wide text-emerald-700 uppercase dark:text-emerald-400">
                    After / Verified ({after.length})
                  </div>
                  {after.map((photo) => (
                    <figure
                      key={photo.id}
                      className="overflow-hidden rounded-xl border border-emerald-200 bg-slate-50 dark:border-emerald-500/30 dark:bg-slate-950"
                    >
                      <img
                        src={photo.dataUrl}
                        alt={photo.caption || 'After / Verified evidence'}
                        className="h-32 w-full object-cover"
                      />
                      <figcaption className="flex items-start justify-between gap-2 px-2.5 py-2 text-[11px]">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-800 dark:text-slate-200">
                            {photo.caption || 'After / Verified'}
                          </div>
                          <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            {formatUkDateTime(photo.timestamp)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveEvidencePhoto(ticket.id, photo.id)}
                          aria-label="Remove photo"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {evidencePhotos.map((photo) => (
                  <figure
                    key={photo.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <img
                      src={photo.dataUrl}
                      alt={photo.caption || photo.tag}
                      className="h-32 w-full object-cover"
                    />
                    <figcaption className="flex items-start justify-between gap-2 px-2.5 py-2 text-[11px]">
                      <div className="min-w-0">
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            photo.tag === 'Before / Issue'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                          }`}
                        >
                          {photo.tag}
                        </span>
                        {photo.caption && (
                          <div className="mt-1 truncate font-medium text-slate-800 dark:text-slate-200">
                            {photo.caption}
                          </div>
                        )}
                        <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          {formatUkDateTime(photo.timestamp)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveEvidencePhoto(ticket.id, photo.id)}
                        aria-label="Remove photo"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No evidence photos attached yet. Capture Before / Issue and After / Verified photos directly from mobile for automatic side-by-side comparison.
            </p>
          )}
        </div>

        {/* On-Site Digital Sign-Off Pad */}
        <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
          <SignaturePad
            existingSignOff={ticket.clientSignOff}
            defaultContactName={site?.clientContact ?? ''}
            onSaveSignOff={(signOff) => onSaveClientSignOff(ticket.id, signOff)}
            onClearSignOff={() => onClearClientSignOff(ticket.id)}
          />
        </div>

        {/* Timestamped Field Notes */}
        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5 text-slate-400" />
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Internal Field Notes ({ticket.notes.length})
            </h3>
          </div>

          {ticket.notes.length > 0 && (
            <div className="space-y-2">
              {ticket.notes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {note.author}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {formatUkDateTime(note.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {note.text}
                  </p>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAddNoteSubmit} className="flex gap-2">
            <label htmlFor="add-field-note" className="sr-only">
              Add timestamped field note
            </label>
            <input
              id="add-field-note"
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Log timestamped field update or sign-off remark..."
              className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="submit"
              aria-label="Post field note"
              className="flex min-h-[44px] w-11 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-50"
              disabled={!noteInput.trim()}
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* Immutable Audit Trail Log */}
        <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <History className="h-3.5 w-3.5 text-slate-400" />
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Immutable Audit Trail (Internal)
              </h3>
            </div>
            <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              Read-only · {ticketAuditEntries.length} entr{ticketAuditEntries.length === 1 ? 'y' : 'ies'}
            </span>
          </div>

          <ol className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
            {ticketAuditEntries.length === 0 ? (
              <li className="text-xs text-slate-500 dark:text-slate-400">
                Audit entries will appear here automatically on every update.
              </li>
            ) : (
              ticketAuditEntries.map((entry) => (
                <li
                  key={entry.id}
                  className="border-b border-slate-200/70 pb-2 text-xs last:border-b-0 last:pb-0 dark:border-slate-800/80"
                >
                  <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {formatUkDateTime(entry.timestamp)} — {entry.actor}
                  </div>
                  <div className="mt-0.5 text-slate-800 dark:text-slate-200">{entry.action}</div>
                </li>
              ))
            )}
          </ol>
        </div>
      </div>
    </BottomSheet>
  );
};
