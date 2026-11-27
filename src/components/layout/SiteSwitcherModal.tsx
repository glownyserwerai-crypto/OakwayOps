import React, { useEffect, useState } from 'react';
import { Check, Layers, Plus } from 'lucide-react';
import {
  CommissioningItem,
  DEFAULT_FIELD_ENGINEER,
  SYSTEM_ACTORS,
  SiteProject,
  SiteStage,
  SystemActor,
  Ticket,
} from '../../types';
import { calculateRagStatus, calculateReadiness, isActiveTicket } from '../../utils/analytics';
import { BottomSheet } from '../ui/BottomSheet';
import { RagBadge } from '../ui/StatusIndicators';

interface SiteSwitcherModalProps {
  open: boolean;
  initialCreateMode?: boolean;
  onClose: () => void;
  sites: SiteProject[];
  tickets: Ticket[];
  commissioningItems: CommissioningItem[];
  selectedSiteId: string;
  onSelectSite: (siteId: string) => void;
  onCreateSite: (input: {
    name: string;
    shortName: string;
    client: string;
    clientCompany?: string;
    siteAddress?: string;
    clientContact?: string;
    location: string;
    stage: SiteStage;
    leadEngineer: SystemActor;
    externalReference: string;
    targetHandover: string;
    applyShuttleTemplate: boolean;
  }) => void;
}

const STAGES: SiteStage[] = [
  'Active Commissioning',
  'Site Assessment & Prep',
  'Ongoing R&D',
  'Handed Over',
];

export const SiteSwitcherModal: React.FC<SiteSwitcherModalProps> = ({
  open,
  initialCreateMode = false,
  onClose,
  sites,
  tickets,
  commissioningItems,
  selectedSiteId,
  onSelectSite,
  onCreateSite,
}) => {
  const [creating, setCreating] = useState(initialCreateMode);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [clientCompany, setClientCompany] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [clientContact, setClientContact] = useState('');
  const [location, setLocation] = useState('');
  const [stage, setStage] = useState<SiteStage>('Active Commissioning');
  const [leadEngineer, setLeadEngineer] = useState<SystemActor>(DEFAULT_FIELD_ENGINEER);
  const [externalReference, setExternalReference] = useState('');
  const [targetHandover, setTargetHandover] = useState('');
  const [applyShuttleTemplate, setApplyShuttleTemplate] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setCreating(initialCreateMode || sites.length === 0);
      setError('');
    }
  }, [open, initialCreateMode, sites.length]);

  const resetForm = () => {
    setName('');
    setShortName('');
    setClientCompany('');
    setSiteAddress('');
    setClientContact('');
    setLocation('');
    setStage('Active Commissioning');
    setLeadEngineer(DEFAULT_FIELD_ENGINEER);
    setExternalReference('');
    setTargetHandover('');
    setApplyShuttleTemplate(true);
    setError('');
    setCreating(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a project or site title.');
      return;
    }
    const cleanClientCompany = clientCompany.trim();
    onCreateSite({
      name: name.trim(),
      shortName: shortName.trim() || name.trim().split('–')[0].trim(),
      client: cleanClientCompany || 'Oakway Storage Client',
      clientCompany: cleanClientCompany || undefined,
      siteAddress: siteAddress.trim() || undefined,
      clientContact: clientContact.trim() || undefined,
      location: location.trim() || siteAddress.trim() || 'United Kingdom',
      stage,
      leadEngineer,
      externalReference: externalReference.trim(),
      targetHandover: targetHandover.trim() || 'TBC',
      applyShuttleTemplate,
    });
    handleClose();
  };

  const overallReadiness = calculateReadiness(commissioningItems);
  const overallRag = calculateRagStatus(overallReadiness, tickets, commissioningItems.length);

  return (
    <BottomSheet
      open={open}
      onClose={handleClose}
      title={creating ? 'New Site / Project' : 'Switch Site or Workstream'}
      subtitle={
        creating
          ? 'Create a site workstream operated by Kamil Kopec & Alvin Clarke'
          : 'Oakway Storage / Pointer Group portfolio'
      }
      footer={
        creating ? (
          <div className="flex items-center gap-3">
            {sites.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCreating(false);
                  setError('');
                }}
                className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Back
              </button>
            )}
            <button
              type="submit"
              form="new-site-form"
              className="min-h-[44px] flex-[1.5] rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-500 active:scale-[0.99]"
            >
              Create Site Project
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-sky-500 active:scale-[0.99]"
          >
            <Plus className="h-4 w-4" />
            <span>New Site / Project</span>
          </button>
        )
      }
    >
      {!creating ? (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => {
              onSelectSite('all');
              handleClose();
            }}
            className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors ${
              selectedSiteId === 'all'
                ? 'border-sky-500 bg-sky-50/70 dark:border-sky-500/60 dark:bg-sky-500/10'
                : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:bg-slate-800/60'
            }`}
          >
            <div className="flex min-w-0 items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <Layers className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
                    All Sites Overview
                  </span>
                  {selectedSiteId === 'all' && (
                    <Check className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Consolidated executive rollup · {sites.length} programme{sites.length === 1 ? '' : 's'} ·{' '}
                  <span className="font-mono tabular-nums">{overallReadiness}%</span> readiness
                </p>
              </div>
            </div>
            <RagBadge status={overallRag.status} compact />
          </button>

          <div className="pt-1 pb-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Sites &amp; Programmes
          </div>

          {sites.map((site) => {
            const siteChecks = commissioningItems.filter((c) => c.siteId === site.id);
            const siteTickets = tickets.filter((t) => t.siteId === site.id);
            const readiness = calculateReadiness(siteChecks);
            const rag = calculateRagStatus(readiness, siteTickets, siteChecks.length);
            const openCount = siteTickets.filter(isActiveTicket).length;
            const isSelected = selectedSiteId === site.id;

            return (
              <button
                key={site.id}
                type="button"
                onClick={() => {
                  onSelectSite(site.id);
                  handleClose();
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  isSelected
                    ? 'border-sky-500 bg-sky-50/70 dark:border-sky-500/60 dark:bg-sky-500/10'
                    : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 font-mono text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    {site.code}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
                        {site.name}
                      </span>
                      {isSelected && (
                        <Check className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {site.stage} ·{' '}
                      <span className="font-mono tabular-nums">{readiness}%</span> ready ·{' '}
                      <span className="font-mono tabular-nums">{openCount}</span> active ticket{openCount === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
                <RagBadge status={rag.status} compact />
              </button>
            );
          })}
        </div>
      ) : (
        <form id="new-site-form" onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="site-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Site / Project Title *
            </label>
            <input
              id="site-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Campbeltown Bond – Shuttle Commissioning"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="site-short-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Short Label (Mobile Header)
              </label>
              <input
                id="site-short-name"
                type="text"
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder="e.g. Campbeltown Bond"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="site-stage" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Programme Stage
              </label>
              <select
                id="site-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value as SiteStage)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="site-client" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Client Company / Organisation
              </label>
              <input
                id="site-client"
                type="text"
                value={clientCompany}
                onChange={(e) => setClientCompany(e.target.value)}
                placeholder="e.g. Pointer Group"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="site-client-contact" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Client Contact (Site Manager / Rep)
              </label>
              <input
                id="site-client-contact"
                type="text"
                value={clientContact}
                onChange={(e) => setClientContact(e.target.value)}
                placeholder="e.g. Ian MacLeod, Site Operations Manager"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="site-address" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Site Address (For Client Reports)
              </label>
              <input
                id="site-address"
                type="text"
                value={siteAddress}
                onChange={(e) => setSiteAddress(e.target.value)}
                placeholder="e.g. Unit 4, Bond Industrial Park, Argyll PA28"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="site-location" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Region / Location
              </label>
              <input
                id="site-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Argyll, Scotland"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="site-lead" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Lead Owner
              </label>
              <select
                id="site-lead"
                value={leadEngineer}
                onChange={(e) => setLeadEngineer(e.target.value as SystemActor)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {SYSTEM_ACTORS.map((actor) => (
                  <option key={actor} value={actor}>
                    {actor}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="site-handover" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Target SAT Handover
              </label>
              <input
                id="site-handover"
                type="text"
                value={targetHandover}
                onChange={(e) => setTargetHandover(e.target.value)}
                placeholder="e.g. TBC or DD MMM YYYY"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="site-ext-ref" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              External / On-Site Reference (Optional)
            </label>
            <input
              id="site-ext-ref"
              type="text"
              value={externalReference}
              onChange={(e) => setExternalReference(e.target.value)}
              placeholder="Optional note for warehouse bond contact or third-party vendor"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
            <input
              type="checkbox"
              checked={applyShuttleTemplate}
              onChange={(e) => setApplyShuttleTemplate(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            <span className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              <strong className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                Apply Pallet Shuttle Commissioning Template
              </strong>
              Pre-loads 11 standard technical checks across CODESYS PLC, Hydraulics, Sensors &amp; Encoders, StoreLogiq WCS, and Mechanical alignment.
            </span>
          </label>
        </form>
      )}
    </BottomSheet>
  );
};
