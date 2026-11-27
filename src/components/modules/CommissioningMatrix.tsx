import React, { useState } from 'react';
import { ChevronDown, ChevronRight, FolderPlus, Layers, Plus, Trash2 } from 'lucide-react';
import {
  CommissioningItem,
  ENGINEERING_DOMAINS,
  EngineeringDomain,
  SiteProject,
} from '../../types';
import { calculateReadiness, formatUkDateTime } from '../../utils/analytics';
import { BottomSheet } from '../ui/BottomSheet';
import { MatrixStatusButton } from '../ui/StatusIndicators';

interface CommissioningMatrixProps {
  selectedSite: SiteProject | null;
  sites: SiteProject[];
  commissioningItems: CommissioningItem[];
  onCycleCheckStatus: (checkId: string) => void;
  onAddCheck: (input: {
    siteId: string;
    domain: EngineeringDomain;
    item: string;
    targetSpec: string;
  }) => void;
  onApplyTemplate: (siteId: string) => void;
  onDeleteCheck: (checkId: string) => void;
  onClearSiteChecks: (siteId: string) => void;
  onOpenCreateFirstSite: () => void;
}

const DOMAIN_DESCRIPTIONS: Record<EngineeringDomain, string> = {
  'PLC / CODESYS': 'IEC 61131-3 state machine validation, fault recovery & safety interlocks',
  Hydraulics: 'Solenoid valve timing, pressure relief calibration & lift cycle repeatability',
  'Sensors & Encoders': 'Rotary encoder scaling, Sick laser alignment & pallet/load detection',
  'StoreLogiq WCS': 'Telemetry handshake, mission queue dispatch & error code mapping',
  'Mechanical & Site': 'Rail gauge tolerances, end-stop buffers & site isolation readiness',
};

export const CommissioningMatrix: React.FC<CommissioningMatrixProps> = ({
  selectedSite,
  sites,
  commissioningItems,
  onCycleCheckStatus,
  onAddCheck,
  onApplyTemplate,
  onDeleteCheck,
  onClearSiteChecks,
  onOpenCreateFirstSite,
}) => {
  const [expandedDomains, setExpandedDomains] = useState<Record<string, boolean>>({
    'PLC / CODESYS': true,
    Hydraulics: true,
    'Sensors & Encoders': true,
    'StoreLogiq WCS': true,
    'Mechanical & Site': true,
  });

  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [newSiteId, setNewSiteId] = useState(selectedSite?.id ?? sites[0]?.id ?? '');
  const [newDomain, setNewDomain] = useState<EngineeringDomain>('PLC / CODESYS');
  const [newItem, setNewItem] = useState('');
  const [newSpec, setNewSpec] = useState('');
  const [templateFeedback, setTemplateFeedback] = useState('');
  const [confirmClearSite, setConfirmClearSite] = useState(false);

  if (sites.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-base font-bold text-slate-900 dark:text-slate-50">
          Commissioning &amp; Automation Matrix
        </h1>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Create your first site workstream to track CODESYS PLC, Hydraulic, Sensor, and StoreLogiq WCS verification checks.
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

  const scopedChecks = selectedSite
    ? commissioningItems.filter((c) => c.siteId === selectedSite.id)
    : commissioningItems;
  const overallReadiness = calculateReadiness(scopedChecks);
  const siteNameById = new Map(sites.map((s) => [s.id, s.shortName]));

  const toggleDomain = (domain: EngineeringDomain) => {
    setExpandedDomains((prev) => ({ ...prev, [domain]: !prev[domain] }));
  };

  const handleOpenAdd = () => {
    setNewSiteId(selectedSite?.id ?? sites[0]?.id ?? '');
    setAddSheetOpen(true);
  };

  const handleCreateCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.trim() || !newSiteId) return;
    onAddCheck({
      siteId: newSiteId,
      domain: newDomain,
      item: newItem.trim(),
      targetSpec: newSpec.trim(),
    });
    setNewItem('');
    setNewSpec('');
    setAddSheetOpen(false);
  };

  const handleApplyTemplate = () => {
    const targetId = selectedSite?.id ?? sites[0]?.id;
    if (!targetId) return;
    onApplyTemplate(targetId);
    const siteName = siteNameById.get(targetId) ?? 'site';
    setTemplateFeedback(`Pallet Shuttle Commissioning Template applied to ${siteName}.`);
    setTimeout(() => setTemplateFeedback(''), 4000);
  };

  return (
    <div className="space-y-4">
      {/* Header Summary Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-50 sm:text-lg">
              Commissioning &amp; Automation Matrix
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {selectedSite ? selectedSite.name : 'All Sites Consolidated'} ·{' '}
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {overallReadiness}%
              </span>{' '}
              overall readiness ({scopedChecks.length} check{scopedChecks.length === 1 ? '' : 's'})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedSite && scopedChecks.length > 0 && (
              !confirmClearSite ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearSite(true)}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="whitespace-nowrap">Clear Matrix</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClearSiteChecks(selectedSite.id);
                      setConfirmClearSite(false);
                    }}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="whitespace-nowrap">Confirm Clear ({scopedChecks.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearSite(false)}
                    className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    Cancel
                  </button>
                </div>
              )
            )}
            {selectedSite && (
              <button
                type="button"
                onClick={() => {
                  setConfirmClearSite(false);
                  handleApplyTemplate();
                }}
                className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 sm:flex-none"
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">Apply Shuttle Template</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenAdd}
              className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-sky-500 sm:flex-none"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">Add Check Item</span>
            </button>
          </div>
        </div>

        {/* Status Legend */}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-200 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span>Tap any status button to cycle:</span>
          <span className="font-medium text-slate-700 dark:text-slate-300">Pending</span>
          <span aria-hidden="true">→</span>
          <span className="font-medium text-amber-700 dark:text-amber-300">In Calibration</span>
          <span aria-hidden="true">→</span>
          <span className="font-medium text-sky-700 dark:text-sky-300">Field Verified</span>
          <span aria-hidden="true">→</span>
          <span className="font-medium text-emerald-700 dark:text-emerald-300">MD Signed Off</span>
        </div>

        {templateFeedback && (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
            {templateFeedback}
          </div>
        )}
      </div>

      {/* Empty Matrix State when a site exists with 0 checks */}
      {scopedChecks.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No commissioning checks added yet
          </p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Apply the standard 11-point Pallet Shuttle Commissioning Template or add custom site verification items.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {selectedSite && (
              <button
                type="button"
                onClick={handleApplyTemplate}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500"
              >
                <Layers className="h-4 w-4 shrink-0" />
                <span>Apply Shuttle Template (11 Checks)</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenAdd}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Add First Check Item</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {ENGINEERING_DOMAINS.map((domain) => {
            const domainItems = scopedChecks.filter((c) => c.domain === domain);
            const domainScore = calculateReadiness(domainItems);
            const isOpen = !!expandedDomains[domain];

            return (
              <section
                key={domain}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <button
                  type="button"
                  onClick={() => toggleDomain(domain)}
                  aria-expanded={isOpen}
                  className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
                        {domain}
                      </h2>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {DOMAIN_DESCRIPTIONS[domain]}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {domainScore}%
                    </div>
                    <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      {domainItems.length} check{domainItems.length === 1 ? '' : 's'}
                    </div>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-200 dark:border-slate-800">
                    {domainItems.length === 0 ? (
                      <div className="px-4 py-5 text-xs text-slate-500 dark:text-slate-400 sm:px-5">
                        No checks configured in {domain} yet.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {domainItems.map((check) => (
                          <div
                            key={check.id}
                            className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                  {check.item}
                                </span>
                                {!selectedSite && (
                                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                    · {siteNameById.get(check.siteId)}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                Spec: {check.targetSpec}
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 dark:text-slate-400">
                                <span>Verified by: {check.verifiedBy || 'Pending'}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  Updated {formatUkDateTime(check.lastUpdated)}
                                </span>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center justify-end gap-2">
                              <MatrixStatusButton
                                status={check.status}
                                itemName={check.item}
                                onClick={() => onCycleCheckStatus(check.id)}
                              />
                              <button
                                type="button"
                                onClick={() => onDeleteCheck(check.id)}
                                aria-label={`Delete check "${check.item}"`}
                                title="Remove check item"
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-500 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Add Check Item Sheet */}
      <BottomSheet
        open={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
        title="Add Commissioning Check"
        subtitle="Add a measurable acceptance check to the site matrix"
        footer={
          <button
            type="submit"
            form="add-matrix-check-form"
            className="min-h-[44px] w-full rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-500"
          >
            Save Commissioning Check
          </button>
        }
      >
        <form id="add-matrix-check-form" onSubmit={handleCreateCheck} className="space-y-4">
          {!selectedSite && (
            <div>
              <label htmlFor="chk-site" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Target Site
              </label>
              <select
                id="chk-site"
                value={newSiteId}
                onChange={(e) => setNewSiteId(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="chk-domain" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Engineering Domain
            </label>
            <select
              id="chk-domain"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value as EngineeringDomain)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {ENGINEERING_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="chk-item" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Check Item *
            </label>
            <input
              id="chk-item"
              type="text"
              required
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              placeholder="e.g. Battery BMS charge cut-off interlock test"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="chk-spec" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Target Specification / Acceptance Criteria
            </label>
            <textarea
              id="chk-spec"
              rows={3}
              value={newSpec}
              onChange={(e) => setNewSpec(e.target.value)}
              placeholder="e.g. Auto-park triggered at 20% SoC; zero mid-aisle stall"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </form>
      </BottomSheet>
    </div>
  );
};
