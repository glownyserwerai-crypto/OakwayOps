import React, { useEffect, useState } from 'react';
import { Check, Download, Printer, Share2, ShieldCheck, X } from 'lucide-react';
import { SiteProject, Ticket } from '../../types';
import { formatUkDate, formatUkDateTime } from '../../utils/analytics';
import {
  buildClientTicketShareText,
  formatDocumentRef,
  getClientSafeStatusLabel,
  getClientSafeTicketSummary,
  getSiteAddressDisplay,
  getSiteClientDisplayName,
  getSiteContactDisplay,
  shareOrCopyText,
  splitBeforeAfterPhotos,
} from '../../utils/clientDocuments';
import { downloadTicketJobCardPdf } from '../../utils/pdfExport';

interface ClientServiceSheetModalProps {
  open: boolean;
  ticket: Ticket | null;
  site: SiteProject | null;
  onClose: () => void;
}

export const ClientServiceSheetModal: React.FC<ClientServiceSheetModalProps> = ({
  open,
  ticket,
  site,
  onClose,
}) => {
  const [shareToast, setShareToast] = useState('');

  // Toggle body.printing-job-card while modal is open so @media print isolates ONLY this sheet
  useEffect(() => {
    if (open) {
      document.body.classList.add('printing-job-card');
    } else {
      document.body.classList.remove('printing-job-card');
    }
    return () => {
      document.body.classList.remove('printing-job-card');
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !ticket) return null;

  const docRef = formatDocumentRef('job', ticket.id);
  const issueDate = formatUkDate(new Date().toISOString());
  const clientName = getSiteClientDisplayName(site);
  const siteAddress = getSiteAddressDisplay(site);
  const siteContact = getSiteContactDisplay(site);
  const safeStatus = getClientSafeStatusLabel(ticket.status);
  const safeSummary = getClientSafeTicketSummary(ticket);
  const { before, after, hasPair } = splitBeforeAfterPhotos(ticket.evidencePhotos);

  const handleDownloadPdf = () => {
    try {
      const { filename } = downloadTicketJobCardPdf(ticket, site);
      setShareToast(`Downloaded ${filename}`);
      setTimeout(() => setShareToast(''), 3200);
    } catch {
      window.print();
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleShare = async () => {
    const text = buildClientTicketShareText(ticket, site);
    const outcome = await shareOrCopyText(`Oakway Service Update — ${docRef}`, text);
    if (outcome === 'copied') {
      setShareToast('Copied client-safe update');
      setTimeout(() => setShareToast(''), 2800);
    } else if (outcome === 'shared') {
      setShareToast('Share sheet opened');
      setTimeout(() => setShareToast(''), 2200);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Client Service Completion Sheet ${docRef}`}
      className="print-job-card-backdrop fixed inset-0 z-50 flex flex-col bg-slate-950/85 backdrop-blur-xs sm:items-center sm:justify-center sm:p-6"
    >
      {/* Top Action Bar (Hidden in Print) */}
      <div className="no-print flex w-full max-w-3xl items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3 py-3 text-slate-100 sm:rounded-t-2xl sm:border sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-emerald-300 uppercase">
            <ShieldCheck className="h-3 w-3 shrink-0" />
            <span>Client Safe</span>
          </span>
          <span className="truncate font-mono text-xs font-semibold text-slate-200">
            {docRef}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {shareToast && (
            <span className="hidden items-center gap-1 text-xs font-medium text-emerald-300 sm:inline-flex">
              <Check className="h-3.5 w-3.5" />
              <span>{shareToast}</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share client-safe update"
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 sm:px-3"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Share Update</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-sky-500 px-3 text-xs font-semibold text-slate-950 hover:bg-sky-400 sm:px-3.5"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span>Download PDF</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            aria-label="Print Client Service Sheet"
            title="Print"
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white sm:flex"
          >
            <Printer className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Client Service Sheet"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable A4 Light Mode Sheet */}
      <div className="print-job-card-surface flex-1 overflow-y-auto bg-white p-5 text-slate-900 sm:max-h-[84dvh] sm:w-full sm:max-w-3xl sm:rounded-b-2xl sm:border-x sm:border-b sm:border-slate-300 sm:p-8">
        {shareToast && (
          <div className="no-print mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 sm:hidden">
            {shareToast}
          </div>
        )}

        {/* Corporate A4 Header */}
        <header className="print-break-avoid flex flex-col justify-between gap-4 border-b-2 border-slate-900 pb-4 sm:flex-row sm:items-end">
          <div>
            <div className="font-display text-xs font-extrabold tracking-widest text-slate-600 uppercase">
              OAKWAY STORAGE | POINTER GROUP
            </div>
            <h1 className="mt-1 font-display text-xl font-bold tracking-tight text-slate-950">
              Client Service Completion Sheet
            </h1>
            <p className="mt-0.5 text-xs text-slate-600">
              Official Field Engineering &amp; Commissioning Service Record
            </p>
          </div>
          <div className="shrink-0 text-left font-mono text-xs text-slate-600 sm:text-right">
            <div className="font-bold text-slate-950">Document Ref: {docRef}</div>
            <div>Issue Date: {issueDate}</div>
            <div>Status: {safeStatus}</div>
          </div>
        </header>

        {/* Document Control & Client Info Grid */}
        <section className="print-break-avoid mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-3">
          <div>
            <div className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
              Client Organisation
            </div>
            <div className="mt-0.5 font-semibold text-slate-900">{clientName}</div>
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
              Site / Workstream
            </div>
            <div className="mt-0.5 font-semibold text-slate-900">
              {site ? site.name : 'Oakway Project Site'}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
              Site Address
            </div>
            <div className="mt-0.5 font-semibold text-slate-900">{siteAddress}</div>
          </div>
          <div>
            <div className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
              Site Contact
            </div>
            <div className="mt-0.5 font-semibold text-slate-900">{siteContact}</div>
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

        {/* Service Item & Client Summary */}
        <section className="print-break-avoid mt-6 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
            <h2 className="font-display text-sm font-bold text-slate-950">
              01. Service Item &amp; Work Summary
            </h2>
            <span className="font-mono text-xs font-semibold text-slate-700">
              {ticket.id} · {ticket.domain}
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-950">{ticket.title}</h3>
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                {safeStatus}
              </span>
            </div>
            <p className="mt-2.5 whitespace-pre-line text-xs leading-relaxed text-slate-700">
              {safeSummary}
            </p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 pt-2 font-mono text-[11px] text-slate-500">
              <span>Logged: {formatUkDate(ticket.createdAt)}</span>
              <span>Last Updated: {formatUkDateTime(ticket.updatedAt)}</span>
            </div>
          </div>
        </section>

        {/* Before / After Photographic Evidence */}
        {(ticket.evidencePhotos ?? []).length > 0 && (
          <section className="mt-6 space-y-3">
            <h2 className="border-b border-slate-200 pb-1.5 font-display text-sm font-bold text-slate-950">
              02. Photographic Verification Evidence ({ticket.evidencePhotos.length})
            </h2>

            {hasPair ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <div className="text-[11px] font-bold tracking-wide text-amber-800 uppercase">
                    Before / Issue ({before.length})
                  </div>
                  {before.map((photo) => (
                    <figure
                      key={photo.id}
                      className="print-break-avoid overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                    >
                      <img
                        src={photo.dataUrl}
                        alt={photo.caption || 'Before / Issue photo'}
                        className="h-44 w-full object-cover"
                      />
                      <figcaption className="px-3 py-2 text-[11px] text-slate-700">
                        <div className="font-semibold">{photo.caption || 'Before / Issue'}</div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {formatUkDateTime(photo.timestamp)}
                        </div>
                      </figcaption>
                    </figure>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-bold tracking-wide text-emerald-800 uppercase">
                    After / Verified ({after.length})
                  </div>
                  {after.map((photo) => (
                    <figure
                      key={photo.id}
                      className="print-break-avoid overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                    >
                      <img
                        src={photo.dataUrl}
                        alt={photo.caption || 'After / Verified photo'}
                        className="h-44 w-full object-cover"
                      />
                      <figcaption className="px-3 py-2 text-[11px] text-slate-700">
                        <div className="font-semibold">{photo.caption || 'After / Verified'}</div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {formatUkDateTime(photo.timestamp)}
                        </div>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {ticket.evidencePhotos.map((photo) => (
                  <figure
                    key={photo.id}
                    className="print-break-avoid overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                  >
                    <img
                      src={photo.dataUrl}
                      alt={photo.caption || photo.tag}
                      className="h-44 w-full object-cover"
                    />
                    <figcaption className="px-3 py-2 text-[11px] text-slate-700">
                      <span className="font-semibold">{photo.tag}</span>
                      {photo.caption ? ` — ${photo.caption}` : ''}
                      <div className="font-mono text-[10px] text-slate-500">
                        {formatUkDateTime(photo.timestamp)}
                      </div>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </section>
        )}

        {/* On-Site Digital Sign-Off & Dual Confirmation */}
        <section className="print-break-avoid mt-7 border-t-2 border-slate-900 pt-5">
          <h2 className="font-display text-xs font-bold tracking-wider text-slate-600 uppercase">
            Client &amp; Oakway Service Sign-Off
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
            {/* Client Sign-Off Column */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-[11px] font-semibold text-slate-500 uppercase">
                Client On-Site Sign-Off
              </div>
              {ticket.clientSignOff ? (
                <div className="mt-2.5 space-y-2">
                  <div className="overflow-hidden rounded-lg border border-slate-200 bg-white p-2">
                    <img
                      src={ticket.clientSignOff.signatureDataUrl}
                      alt={`Client signature by ${ticket.clientSignOff.signerName}`}
                      className="mx-auto max-h-24 w-auto object-contain"
                    />
                  </div>
                  <div className="text-xs font-bold text-slate-950">
                    {ticket.clientSignOff.signerName}
                  </div>
                  {ticket.clientSignOff.signerRole && (
                    <div className="text-[11px] text-slate-600">
                      {ticket.clientSignOff.signerRole}
                    </div>
                  )}
                  <div className="font-mono text-[10px] text-slate-500">
                    Digitally Signed: {formatUkDateTime(ticket.clientSignOff.signedAt)}
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-3 text-xs text-slate-600">
                  <div>
                    <div className="text-[11px] text-slate-500">Name &amp; Title</div>
                    <div className="mt-3 border-b border-slate-400" />
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Signature</div>
                    <div className="mt-6 border-b border-slate-400" />
                  </div>
                  <div className="font-mono text-[11px] text-slate-500">
                    Date: ________________________
                  </div>
                </div>
              )}
            </div>

            {/* Oakway Storage Sign-Off Column */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-[11px] font-semibold text-slate-500 uppercase">
                Oakway Storage / Pointer Group
              </div>
              <div className="mt-3 space-y-2.5 text-xs">
                <div>
                  <div className="text-[11px] text-slate-500">Field Engineering &amp; Verification</div>
                  <div className="font-display text-sm font-bold text-slate-950">Kamil Kopec</div>
                </div>
                <div className="border-t border-slate-200 pt-2">
                  <div className="text-[11px] text-slate-500">Managing Director Approval</div>
                  <div className="font-display text-sm font-bold text-slate-950">Alvin Clarke</div>
                </div>
                <div className="font-mono text-[10px] text-slate-500">
                  Issued: {issueDate} · Ref: {docRef}
                </div>
              </div>
            </div>
          </div>

          <footer className="print-footer-confidential mt-6 border-t border-slate-200 pt-3 text-center text-[10px] text-slate-500">
            Oakway Storage / Pointer Group — Client Project Documentation | Strictly Confidential
          </footer>
        </section>
      </div>
    </div>
  );
};
