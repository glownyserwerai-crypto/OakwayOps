import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  Lock,
  RotateCcw,
  Share,
  Smartphone,
  Upload,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { SystemActor, WorkspaceData } from '../../types';
import { formatUkDateTime } from '../../utils/analytics';
import { BottomSheet } from '../ui/BottomSheet';

interface WorkspaceSettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  workspace: WorkspaceData;
  authenticatedUser: SystemActor;
  authenticatedRoleTitle: string;
  onLockSession: () => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => { ok: boolean; error?: string };
  onResetWorkspace: () => void;
}

export const WorkspaceSettingsDrawer: React.FC<WorkspaceSettingsDrawerProps> = ({
  open,
  onClose,
  workspace,
  authenticatedUser,
  authenticatedRoleTitle,
  onLockSession,
  onExportJson,
  onImportJson,
  onResetWorkspace,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(
    null
  );
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      const result = onImportJson(content);
      if (result.ok) {
        setStatusMessage({ type: 'ok', text: `Workspace imported cleanly from "${file.name}".` });
      } else {
        setStatusMessage({ type: 'error', text: result.error ?? 'Import failed.' });
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <BottomSheet
      open={open}
      onClose={() => {
        setConfirmReset(false);
        setStatusMessage(null);
        onClose();
      }}
      title="Workspace & Data Settings"
      subtitle="Live production schema (v4) · session, PWA & JSON tools"
    >
      <div className="space-y-5">
        {statusMessage && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              statusMessage.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        {/* Active Session & Lock */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Authorised Session
            </div>
            <div className="mt-0.5 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {authenticatedUser}
            </div>
            <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {authenticatedRoleTitle}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onLockSession();
            }}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/20"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Lock / Switch User</span>
          </button>
        </div>

        {/* Workspace Snapshot Summary */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Dataset Summary
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                {workspace.sites.length}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Sites</div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                {workspace.tickets.length}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Tickets</div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                {workspace.commissioningItems.length}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Matrix</div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                {(workspace.dailyLogs ?? []).length}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Daily Logs</div>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>
              Audit events: <span className="font-mono tabular-nums">{workspace.auditLogs.length}</span>
            </span>
            <span>
              Saved: <span className="font-mono">{formatUkDateTime(workspace.lastModified)}</span>
            </span>
          </div>
        </div>

        {/* Install on Mobile (PWA Guide) */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Install on Mobile
              </h3>
            </div>
            {isInstalled && (
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                Installed
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Add Oakway OpsHub to your smartphone home screen for full-screen native app launch:
          </p>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={() => {
                install().catch(() => {});
              }}
              className="mt-3 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-sky-500"
            >
              <Download className="h-4 w-4" />
              <span>Install Oakway OpsHub App</span>
            </button>
          )}

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                <Share className="h-3 w-3 text-sky-600 dark:text-sky-400" />
                <span>iPhone / iPad (Safari)</span>
              </div>
              <ol className="mt-1 list-inside list-decimal space-y-0.5 text-slate-600 dark:text-slate-400">
                <li>Tap the Share icon in Safari.</li>
                <li>Tap <strong>Add to Home Screen</strong>.</li>
              </ol>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Android (Chrome)
              </div>
              <ol className="mt-1 list-inside list-decimal space-y-0.5 text-slate-600 dark:text-slate-400">
                <li>Tap the <strong>⋮</strong> browser menu.</li>
                <li>Tap <strong>Add to Home screen</strong>.</li>
              </ol>
            </div>
          </div>
        </div>

        {/* Export / Import Controls */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Bulk Import &amp; Backup
          </h3>

          <button
            type="button"
            onClick={() => {
              onExportJson();
              setStatusMessage({ type: 'ok', text: 'Workspace JSON exported.' });
            }}
            className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:hover:bg-slate-800/70"
          >
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Export Full Workspace (JSON)
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Downloads sites, tickets, matrix, dailyLogs, auditLogs, reportNotes &amp; feedback
              </div>
            </div>
            <Download className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:hover:bg-slate-800/70"
          >
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Import Workspace (JSON)
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Validates and loads real historical logs matching INITIAL_WORKSPACE_DATA schema
              </div>
            </div>
            <Upload className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
          </button>
        </div>

        {/* Reset Workspace */}
        <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Workspace Reset
          </h3>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-rose-200 bg-rose-50/60 px-4 py-3 text-left text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/15"
            >
              <div>
                <div className="text-sm font-semibold">Reset Workspace</div>
                <div className="text-xs opacity-80">
                  Restores all local data back to the verified INITIAL_WORKSPACE_DATA baseline
                </div>
              </div>
              <RotateCcw className="h-4 w-4 shrink-0" />
            </button>
          ) : (
            <div className="rounded-xl border border-rose-300 bg-rose-50 p-3.5 dark:border-rose-500/40 dark:bg-rose-500/10">
              <p className="text-xs font-medium text-rose-800 dark:text-rose-200">
                Confirm workspace reset? Local edits will be replaced with the verified historical baseline dataset.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetWorkspace();
                    setConfirmReset(false);
                    setStatusMessage({
                      type: 'ok',
                      text: 'Workspace restored to verified INITIAL_WORKSPACE_DATA baseline.',
                    });
                  }}
                  className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Confirm Reset</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
};
