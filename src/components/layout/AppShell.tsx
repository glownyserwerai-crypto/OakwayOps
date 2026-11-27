import React from 'react';
import {
  Activity,
  ChevronDown,
  ClipboardCheck,
  FileText,
  Lock,
  MessageSquarePlus,
  Moon,
  Settings,
  Sun,
  Ticket as TicketIcon,
} from 'lucide-react';
import { ActiveTab, RoleView, SiteProject, SystemActor, ThemeMode } from '../../types';

interface AppShellProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  roleView: RoleView;
  onChangeRoleView: (role: RoleView) => void;
  authenticatedUser: SystemActor;
  onLockSession: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  selectedSite: SiteProject | null; // null means All Sites Overview or empty workspace
  siteCount: number;
  onOpenSiteSwitcher: () => void;
  onOpenSettings: () => void;
  pushbackCount: number;
  feedbackCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: ActiveTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'pulse', label: 'Executive Pulse', shortLabel: 'Pulse', icon: Activity },
  { id: 'tickets', label: 'Tickets & Audit', shortLabel: 'Tickets', icon: TicketIcon },
  { id: 'matrix', label: 'Commissioning Matrix', shortLabel: 'Matrix', icon: ClipboardCheck },
  { id: 'reports', label: 'Report Builder', shortLabel: 'Reports', icon: FileText },
  { id: 'feedback', label: 'MD Feedback', shortLabel: 'Feedback', icon: MessageSquarePlus },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  roleView,
  onChangeRoleView,
  authenticatedUser,
  onLockSession,
  theme,
  onToggleTheme,
  selectedSite,
  siteCount,
  onOpenSiteSwitcher,
  onOpenSettings,
  pushbackCount,
  feedbackCount,
  children,
}) => {
  const siteButtonLabel =
    siteCount === 0
      ? 'Add First Site'
      : selectedSite
      ? selectedSite.shortName
      : 'All Sites';
  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab);

  return (
    <div id="app-shell-root" className="min-h-dvh bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:flex">
      {/* Desktop Left Sidebar (lg+) */}
      <aside className="no-print hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white dark:lg:border-slate-800 dark:lg:bg-slate-900">
        {/* Brand Block */}
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 font-display text-xs font-extrabold tracking-tight text-white dark:bg-sky-500 dark:text-slate-950">
              OW
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
                Oakway OpsHub
              </div>
              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                Oakway Storage · Pointer Group
              </div>
            </div>
          </div>
        </div>

        {/* Site Switcher Card in Sidebar */}
        <div className="border-b border-slate-200 p-3.5 dark:border-slate-800">
          <div className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Active Site / Programme
          </div>
          <button
            type="button"
            onClick={onOpenSiteSwitcher}
            aria-label="Switch active site or project"
            className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-950 dark:hover:border-slate-600 dark:hover:bg-slate-800"
          >
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                {siteCount === 0
                  ? 'No Sites Configured'
                  : selectedSite
                  ? selectedSite.shortName
                  : 'All Sites Overview'}
              </div>
              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {siteCount === 0
                  ? 'Tap to create first project'
                  : selectedSite
                  ? selectedSite.stage
                  : 'Consolidated Executive Rollup'}
              </div>
            </div>
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          </button>
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Main navigation" className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[42px] w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-sky-500/15 dark:text-sky-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                </span>
                {item.id === 'tickets' && pushbackCount > 0 && (
                  <span
                    className={`font-mono text-[11px] font-semibold tabular-nums ${
                      active
                        ? 'text-rose-200 dark:text-rose-300'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {pushbackCount}
                  </span>
                )}
                {item.id === 'feedback' && feedbackCount > 0 && (
                  <span className="font-mono text-[11px] tabular-nums opacity-75">
                    {feedbackCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Perspective & Utility Controls */}
        <div className="space-y-3 border-t border-slate-200 p-3.5 dark:border-slate-800">
          <div>
            <div className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Perspective
            </div>
            <div
              role="group"
              aria-label="Perspective mode"
              className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950"
            >
              <button
                type="button"
                onClick={() => onChangeRoleView('md')}
                aria-pressed={roleView === 'md'}
                className={`min-h-[34px] rounded-lg px-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  roleView === 'md'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                MD View
              </button>
              <button
                type="button"
                onClick={() => onChangeRoleView('ops')}
                aria-pressed={roleView === 'ops'}
                className={`min-h-[34px] rounded-lg px-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  roleView === 'ops'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Field Ops
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span className="whitespace-nowrap">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open workspace and data settings"
              className="flex min-h-[38px] w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onLockSession}
              aria-label="Lock or switch user"
              title="Lock / Switch User"
              className="flex min-h-[38px] w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-amber-400/60 hover:text-amber-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:border-amber-500/40 dark:hover:text-amber-400"
            >
              <Lock className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-dvh flex-1 flex-col lg:pl-64">
        {/* Compact Sticky Mobile Header (< lg) */}
        <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md pt-safe dark:border-slate-800 dark:bg-slate-950/95 lg:hidden">
          <div className="flex h-[52px] items-center justify-between gap-2 px-3">
            {/* Site Switcher Trigger */}
            <button
              type="button"
              onClick={onOpenSiteSwitcher}
              aria-label={`Selected site: ${siteButtonLabel}. Tap to switch sites`}
              className="flex min-h-[40px] min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-left transition-colors active:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:active:bg-slate-800"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-900 font-display text-[10px] font-extrabold text-white dark:bg-sky-500 dark:text-slate-950">
                {selectedSite ? selectedSite.code : 'OW'}
              </span>
              <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                {siteButtonLabel}
              </span>
              <ChevronDown className="ml-auto h-3.5 w-3.5 shrink-0 text-slate-400" />
            </button>

            {/* Compact MD / Ops Pill Toggle */}
            <div
              role="group"
              aria-label="Role view switch"
              className="flex shrink-0 items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-900"
            >
              <button
                type="button"
                onClick={() => onChangeRoleView('md')}
                aria-pressed={roleView === 'md'}
                className={`min-h-[34px] rounded-md px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  roleView === 'md'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-sky-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                MD
              </button>
              <button
                type="button"
                onClick={() => onChangeRoleView('ops')}
                aria-pressed={roleView === 'ops'}
                className={`min-h-[34px] rounded-md px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  roleView === 'ops'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-sky-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Ops
              </button>
            </div>

            {/* Theme Toggle, Settings & Lock */}
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="flex h-10 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Open workspace settings"
                className="flex h-10 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onLockSession}
                aria-label="Lock or switch user"
                title="Lock / Switch User"
                className="flex h-10 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              >
                <Lock className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Desktop Contextual Top Bar (lg+) */}
        <header className="no-print sticky top-0 z-20 hidden h-16 items-center justify-between gap-6 border-b border-slate-200 bg-white/90 px-8 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90 lg:flex">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="font-semibold text-slate-900 dark:text-slate-50 whitespace-nowrap">
              {currentNav?.label}
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
              /
            </span>
            <span className="truncate text-slate-500 dark:text-slate-400">
              {siteCount === 0
                ? 'Ready for Production Data'
                : selectedSite
                ? selectedSite.name
                : 'All Sites Overview'}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="whitespace-nowrap">
              Signed in:{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                {authenticatedUser}
              </strong>{' '}
              <span className="text-slate-400 dark:text-slate-500">
                ({roleView === 'md' ? 'MD View' : 'Field Ops'})
              </span>
            </span>
            <button
              type="button"
              onClick={onLockSession}
              aria-label="Lock or switch user"
              className="flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-amber-400/60 hover:text-amber-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-amber-500/40 dark:hover:text-amber-300"
            >
              <Lock className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">Lock</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-3.5 pt-4 pb-24 sm:px-5 lg:px-8 lg:py-6">
          {children}
        </main>

        {/* Fixed Mobile Bottom Tab Bar (< lg) */}
        <nav
          aria-label="Mobile bottom navigation"
          className="no-print fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe dark:border-slate-800 dark:bg-slate-900/95 lg:hidden"
        >
          <div className="grid h-[54px] grid-cols-5 items-center px-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex h-full flex-col items-center justify-center gap-0.5 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-sky-500 ${
                    active
                      ? 'text-sky-600 dark:text-sky-400'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <div className="relative">
                    <Icon className={`h-5 w-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                    {item.id === 'tickets' && pushbackCount > 0 && (
                      <span
                        aria-label={`${pushbackCount} pushback risks`}
                        className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[9px] font-bold text-white"
                      >
                        {pushbackCount}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
};
