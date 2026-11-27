import { useEffect, useState } from 'react';
import { PinAccessGate } from './components/auth/PinAccessGate';
import { AppShell } from './components/layout/AppShell';
import { SiteSwitcherModal } from './components/layout/SiteSwitcherModal';
import { WorkspaceSettingsDrawer } from './components/layout/WorkspaceSettingsDrawer';
import { ClientServiceSheetModal } from './components/modules/ClientServiceSheetModal';
import { CommissioningMatrix } from './components/modules/CommissioningMatrix';
import { DailyLogSheet } from './components/modules/DailyLogSheet';
import { ExecutivePulse, PulseSubTab } from './components/modules/ExecutivePulse';
import { MdFeedbackModule } from './components/modules/MdFeedbackModule';
import { QuickLogTicketSheet } from './components/modules/QuickLogTicketSheet';
import { ReportBuilder } from './components/modules/ReportBuilder';
import { TicketDetailSheet } from './components/modules/TicketDetailSheet';
import { TicketingModule } from './components/modules/TicketingModule';
import {
  AccessSession,
  clearStoredSession,
  loadStoredSession,
  saveStoredSession,
} from './config/access';
import {
  DEFAULT_SITE_ID,
  THEME_STORAGE_KEY,
  dataStore,
  loadWorkspaceData,
  resolveSelectedSiteId,
} from './services/dataStore';
import {
  ActiveTab,
  BlockerOwner,
  DEFAULT_FIELD_ENGINEER,
  MANAGING_DIRECTOR,
  RoleView,
  SystemActor,
  ThemeMode,
  WorkspaceData,
} from './types';
import { isActiveTicket } from './utils/analytics';

function readInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export default function App() {
  const [session, setSession] = useState<AccessSession | null>(() => loadStoredSession());
  const [workspace, setWorkspace] = useState<WorkspaceData>(() => loadWorkspaceData());
  const [selectedSiteId, setSelectedSiteId] = useState<string>(() =>
    resolveSelectedSiteId(DEFAULT_SITE_ID, loadWorkspaceData().sites)
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('pulse');
  const [pulseSubTab, setPulseSubTab] = useState<PulseSubTab>('overview');
  const [roleView, setRoleView] = useState<RoleView>(() => loadStoredSession()?.roleView ?? 'md');
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [ticketFilterChip, setTicketFilterChip] = useState<string>('All');
  const [ticketOwnerFilter, setTicketOwnerFilter] = useState<BlockerOwner | null>(null);

  // Sheets & Drawers
  const [siteSwitcherOpen, setSiteSwitcherOpen] = useState(false);
  const [siteSwitcherCreateMode, setSiteSwitcherCreateMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [dailyLogOpen, setDailyLogOpen] = useState(false);
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [jobCardTicketId, setJobCardTicketId] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Guard: if selectedSiteId is not 'all' and no longer matches any site, auto-fallback to sites[0].id
  useEffect(() => {
    const safeId = resolveSelectedSiteId(selectedSiteId, workspace.sites);
    if (safeId !== selectedSiteId) {
      setSelectedSiteId(safeId);
    }
  }, [selectedSiteId, workspace.sites]);

  const handleAuthenticated = (nextSession: AccessSession) => {
    saveStoredSession(nextSession);
    setSession(nextSession);
    setRoleView(nextSession.roleView);
    setSelectedSiteId((prev) => resolveSelectedSiteId(prev, workspace.sites));
    setTicketFilterChip('All');
    setTicketOwnerFilter(null);
    setActiveTab('pulse');
    setPulseSubTab('overview');
  };

  const handleLockSession = () => {
    clearStoredSession();
    setSession(null);
    setSiteSwitcherOpen(false);
    setSiteSwitcherCreateMode(false);
    setSettingsOpen(false);
    setQuickLogOpen(false);
    setDailyLogOpen(false);
    setActiveTicketId(null);
    setJobCardTicketId(null);
  };

  if (!session) {
    return <PinAccessGate onAuthenticated={handleAuthenticated} />;
  }

  const currentActor: SystemActor =
    roleView === 'md' ? MANAGING_DIRECTOR : DEFAULT_FIELD_ENGINEER;

  const effectiveSelectedSiteId = resolveSelectedSiteId(selectedSiteId, workspace.sites);

  const selectedSite =
    effectiveSelectedSiteId === 'all'
      ? null
      : workspace.sites.find((s) => s.id === effectiveSelectedSiteId) ?? workspace.sites[0] ?? null;

  const activeTicket =
    activeTicketId ? workspace.tickets.find((t) => t.id === activeTicketId) ?? null : null;

  const activeTicketSite = activeTicket
    ? workspace.sites.find((s) => s.id === activeTicket.siteId) ?? null
    : null;

  const jobCardTicket =
    jobCardTicketId ? workspace.tickets.find((t) => t.id === jobCardTicketId) ?? null : null;

  const jobCardSite = jobCardTicket
    ? workspace.sites.find((s) => s.id === jobCardTicket.siteId) ?? null
    : null;

  const scopedPushbackCount = workspace.tickets.filter(
    (t) =>
      isActiveTicket(t) &&
      t.pushbackRisk &&
      (selectedSite ? t.siteId === selectedSite.id : true)
  ).length;

  const openSiteSwitcher = (createDirectly = false) => {
    setSiteSwitcherCreateMode(createDirectly);
    setSiteSwitcherOpen(true);
  };

  const handleExportWorkspace = () => {
    const json = dataStore.exportWorkspaceJson(workspace);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `oakway-opshub-workspace-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportWorkspace = (raw: string) => {
    const result = dataStore.importWorkspaceJson(raw);
    if (result.ok) {
      setWorkspace(result.data);
      setSelectedSiteId(resolveSelectedSiteId(DEFAULT_SITE_ID, result.data.sites));
      setActiveTicketId(null);
      setJobCardTicketId(null);
      return { ok: true };
    }
    return { ok: false, error: result.error };
  };

  const handleResetWorkspace = () => {
    const baseline = dataStore.resetWorkspace();
    setWorkspace(baseline);
    setSelectedSiteId(resolveSelectedSiteId(DEFAULT_SITE_ID, baseline.sites));
    setTicketFilterChip('All');
    setTicketOwnerFilter(null);
    setActiveTicketId(null);
    setJobCardTicketId(null);
  };

  const handleOpenTicketsFiltered = (chip: string, owner?: BlockerOwner | null) => {
    setTicketFilterChip(chip);
    setTicketOwnerFilter(owner ?? null);
    setActiveTab('tickets');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  const handleSelectTab = (tab: ActiveTab) => {
    if (tab !== 'tickets') {
      setTicketOwnerFilter(null);
    }
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        roleView={roleView}
        onChangeRoleView={setRoleView}
        authenticatedUser={session.actor}
        onLockSession={handleLockSession}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        selectedSite={selectedSite}
        siteCount={workspace.sites.length}
        onOpenSiteSwitcher={() => openSiteSwitcher(false)}
        onOpenSettings={() => setSettingsOpen(true)}
        pushbackCount={scopedPushbackCount}
        feedbackCount={workspace.mdFeedback.length}
      >
        {activeTab === 'pulse' && (
          <ExecutivePulse
            selectedSite={selectedSite}
            sites={workspace.sites}
            tickets={workspace.tickets}
            commissioningItems={workspace.commissioningItems}
            dailyLogs={workspace.dailyLogs ?? []}
            auditLogs={workspace.auditLogs}
            roleView={roleView}
            subTab={pulseSubTab}
            onChangeSubTab={setPulseSubTab}
            onSelectSite={(id) => setSelectedSiteId(id)}
            onOpenCreateFirstSite={() => openSiteSwitcher(true)}
            onOpenImportSettings={() => setSettingsOpen(true)}
            onOpenTicket={(id) => setActiveTicketId(id)}
            onOpenQuickLog={() => setQuickLogOpen(true)}
            onOpenNewDailyLog={() => setDailyLogOpen(true)}
            onDeleteDailyLog={(logId) =>
              setWorkspace((prev) => dataStore.deleteDailyLog(prev, logId))
            }
            onOpenReports={() => setActiveTab('reports')}
            onOpenFeedback={() => setActiveTab('feedback')}
            onOpenTicketsFiltered={handleOpenTicketsFiltered}
          />
        )}

        {activeTab === 'tickets' && (
          <TicketingModule
            selectedSite={selectedSite}
            sites={workspace.sites}
            tickets={workspace.tickets}
            auditLogs={workspace.auditLogs}
            roleView={roleView}
            activeChip={ticketFilterChip}
            ownerFilter={ticketOwnerFilter}
            onChangeChip={(chip) => {
              setTicketFilterChip(chip);
              if (chip === 'All') {
                setTicketOwnerFilter(null);
              }
            }}
            onClearOwnerFilter={() => setTicketOwnerFilter(null)}
            onOpenTicket={(id) => setActiveTicketId(id)}
            onOpenQuickLog={() => setQuickLogOpen(true)}
            onOpenCreateFirstSite={() => openSiteSwitcher(true)}
          />
        )}

        {activeTab === 'matrix' && (
          <CommissioningMatrix
            selectedSite={selectedSite}
            sites={workspace.sites}
            commissioningItems={workspace.commissioningItems}
            onCycleCheckStatus={(checkId) =>
              setWorkspace((prev) =>
                dataStore.cycleMatrixCheckStatus(prev, checkId, currentActor)
              )
            }
            onAddCheck={(input) =>
              setWorkspace((prev) =>
                dataStore.addMatrixCheck(prev, input, currentActor)
              )
            }
            onApplyTemplate={(siteId) =>
              setWorkspace((prev) =>
                dataStore.applyShuttleTemplateToSite(prev, siteId, currentActor)
              )
            }
            onDeleteCheck={(checkId) =>
              setWorkspace((prev) =>
                dataStore.deleteMatrixCheck(prev, checkId, currentActor)
              )
            }
            onClearSiteChecks={(siteId) =>
              setWorkspace((prev) =>
                dataStore.clearSiteMatrixChecks(prev, siteId, currentActor)
              )
            }
            onOpenCreateFirstSite={() => openSiteSwitcher(true)}
          />
        )}

        {activeTab === 'reports' && (
          <ReportBuilder
            selectedSite={selectedSite}
            sites={workspace.sites}
            tickets={workspace.tickets}
            commissioningItems={workspace.commissioningItems}
            dailyLogs={workspace.dailyLogs ?? []}
            auditLogs={workspace.auditLogs}
            reportNotes={workspace.reportNotes}
            onUpdateReportNotes={(scopeKey, notes) =>
              setWorkspace((prev) =>
                dataStore.updateReportNotes(prev, scopeKey, notes, currentActor)
              )
            }
            onOpenCreateFirstSite={() => openSiteSwitcher(true)}
            onOpenImportSettings={() => setSettingsOpen(true)}
          />
        )}

        {activeTab === 'feedback' && (
          <MdFeedbackModule
            notes={workspace.mdFeedback}
            onAddNote={(input) =>
              setWorkspace((prev) =>
                dataStore.addFeedbackNote(prev, input, MANAGING_DIRECTOR)
              )
            }
            onCycleStatus={(noteId) =>
              setWorkspace((prev) => dataStore.cycleFeedbackStatus(prev, noteId))
            }
            onDeleteNote={(noteId) =>
              setWorkspace((prev) => dataStore.deleteFeedbackNote(prev, noteId))
            }
          />
        )}
      </AppShell>

      {/* Global Slide-Up Sheets / Right-Side Drawers */}
      <SiteSwitcherModal
        open={siteSwitcherOpen}
        initialCreateMode={siteSwitcherCreateMode}
        onClose={() => {
          setSiteSwitcherOpen(false);
          setSiteSwitcherCreateMode(false);
        }}
        sites={workspace.sites}
        tickets={workspace.tickets}
        commissioningItems={workspace.commissioningItems}
        selectedSiteId={effectiveSelectedSiteId}
        onSelectSite={(id) => setSelectedSiteId(id)}
        onCreateSite={(input) => {
          const { workspace: next, site } = dataStore.createSite(
            workspace,
            input,
            currentActor
          );
          setWorkspace(next);
          setSelectedSiteId(site.id);
          if (activeTab !== 'matrix') {
            setActiveTab('pulse');
          }
        }}
      />

      <WorkspaceSettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        workspace={workspace}
        authenticatedUser={session.actor}
        authenticatedRoleTitle={session.roleTitle}
        onLockSession={handleLockSession}
        onExportJson={handleExportWorkspace}
        onImportJson={handleImportWorkspace}
        onResetWorkspace={handleResetWorkspace}
      />

      <QuickLogTicketSheet
        open={quickLogOpen}
        onClose={() => setQuickLogOpen(false)}
        sites={workspace.sites}
        defaultSiteId={effectiveSelectedSiteId}
        onCreateTicket={(input) => {
          const { workspace: next } = dataStore.createTicket(
            workspace,
            input,
            currentActor
          );
          setWorkspace(next);
          setActiveTab('tickets');
          setTicketFilterChip('All');
        }}
      />

      <DailyLogSheet
        open={dailyLogOpen}
        onClose={() => setDailyLogOpen(false)}
        sites={workspace.sites}
        defaultSiteId={effectiveSelectedSiteId}
        onCreateDailyLog={(input) => {
          const { workspace: next } = dataStore.createDailyLog(
            workspace,
            input,
            currentActor
          );
          setWorkspace(next);
          setActiveTab('pulse');
          setPulseSubTab('daily-log');
        }}
      />

      <TicketDetailSheet
        ticket={activeTicket}
        site={activeTicketSite}
        auditLogs={workspace.auditLogs}
        roleView={roleView}
        onClose={() => setActiveTicketId(null)}
        onUpdateTicket={(ticketId, patch) =>
          setWorkspace((prev) =>
            dataStore.updateTicket(prev, ticketId, patch, currentActor)
          )
        }
        onAddNote={(ticketId, note) =>
          setWorkspace((prev) =>
            dataStore.addTicketNote(prev, ticketId, note, currentActor)
          )
        }
        onAddEvidencePhoto={(ticketId, photo) =>
          setWorkspace((prev) =>
            dataStore.addTicketEvidencePhoto(prev, ticketId, photo, currentActor)
          )
        }
        onRemoveEvidencePhoto={(ticketId, photoId) =>
          setWorkspace((prev) =>
            dataStore.removeTicketEvidencePhoto(prev, ticketId, photoId, currentActor)
          )
        }
        onSaveClientSignOff={(ticketId, signOff) =>
          setWorkspace((prev) =>
            dataStore.saveTicketClientSignOff(prev, ticketId, signOff, currentActor)
          )
        }
        onClearClientSignOff={(ticketId) =>
          setWorkspace((prev) =>
            dataStore.clearTicketClientSignOff(prev, ticketId, currentActor)
          )
        }
        onOpenJobCard={() => {
          if (activeTicket) {
            setJobCardTicketId(activeTicket.id);
          }
        }}
      />

      <ClientServiceSheetModal
        open={Boolean(jobCardTicket)}
        ticket={jobCardTicket}
        site={jobCardSite}
        onClose={() => setJobCardTicketId(null)}
      />
    </>
  );
}
