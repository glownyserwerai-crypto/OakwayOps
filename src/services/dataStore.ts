import {
  cloneInitialWorkspace,
  createTemplateCommissioningItems,
} from '../data/initialData';
import {
  AuditLogEntry,
  ClientSignOff,
  CommissioningItem,
  DailyLogCategory,
  DailyLogEntry,
  DEFAULT_FIELD_ENGINEER,
  EngineeringDomain,
  EvidencePhoto,
  EvidencePhotoTag,
  MANAGING_DIRECTOR,
  MdFeedbackNote,
  SiteProject,
  SystemActor,
  Ticket,
  WorkspaceData,
} from '../types';
import {
  deriveSiteCode,
  generateNextDailyLogId,
  generateNextTicketId,
  getNextMatrixStatus,
} from '../utils/analytics';

export const WORKSPACE_STORAGE_KEY = 'oakway_opshub_live_v4';
export const LEGACY_STORAGE_KEYS = [
  'oakway_opshub_v1',
  'oakway_opshub_workspace_v1',
  'oakway_opshub_clean_v2',
  'oakway_opshub_live_v3',
];
export const THEME_STORAGE_KEY = 'oakway_opshub_theme';

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const memoryFallback = new Map<string, string>();

function getDefaultStorage(): StorageAdapter {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return {
    getItem: (key) => memoryFallback.get(key) ?? null,
    setItem: (key, value) => {
      memoryFallback.set(key, value);
    },
    removeItem: (key) => {
      memoryFallback.delete(key);
    },
  };
}

export function validateWorkspacePayload(input: unknown): input is WorkspaceData {
  if (!input || typeof input !== 'object') return false;
  const candidate = input as Partial<WorkspaceData>;
  const hasValidReportNotes =
    candidate.reportNotes !== null &&
    typeof candidate.reportNotes === 'object' &&
    !Array.isArray(candidate.reportNotes);
  const hasValidDailyLogs =
    candidate.dailyLogs === undefined || Array.isArray(candidate.dailyLogs);

  return (
    Array.isArray(candidate.sites) &&
    Array.isArray(candidate.tickets) &&
    Array.isArray(candidate.commissioningItems) &&
    hasValidDailyLogs &&
    Array.isArray(candidate.auditLogs) &&
    hasValidReportNotes &&
    Array.isArray(candidate.mdFeedback)
  );
}

function normaliseTicket(rawTicket: Ticket): Ticket {
  const legacy = rawTicket as Ticket & {
    photos?: Array<{
      id: string;
      name?: string;
      dataUrl: string;
      uploadedAt?: string;
      uploadedBy?: SystemActor;
    }>;
  };

  let evidencePhotos: EvidencePhoto[] = [];
  if (Array.isArray(rawTicket.evidencePhotos)) {
    evidencePhotos = rawTicket.evidencePhotos.map((p) => ({
      id: p.id,
      dataUrl: p.dataUrl,
      tag: p.tag === 'After / Verified' ? 'After / Verified' : 'Before / Issue',
      caption: p.caption,
      timestamp: p.timestamp || rawTicket.updatedAt || new Date().toISOString(),
      uploadedBy: p.uploadedBy,
    }));
  } else if (Array.isArray(legacy.photos)) {
    evidencePhotos = legacy.photos.map((p) => ({
      id: p.id,
      dataUrl: p.dataUrl,
      tag: 'Before / Issue',
      caption: p.name,
      timestamp: p.uploadedAt || rawTicket.updatedAt || new Date().toISOString(),
      uploadedBy: p.uploadedBy,
    }));
  }

  return {
    ...rawTicket,
    clientVisible: typeof rawTicket.clientVisible === 'boolean' ? rawTicket.clientVisible : true,
    clientSummary:
      typeof rawTicket.clientSummary === 'string'
        ? rawTicket.clientSummary
        : rawTicket.description ?? '',
    internalNotes: typeof rawTicket.internalNotes === 'string' ? rawTicket.internalNotes : '',
    evidencePhotos,
    clientSignOff: rawTicket.clientSignOff,
  };
}

function normaliseSite(rawSite: SiteProject): SiteProject {
  return {
    ...rawSite,
    clientCompany: rawSite.clientCompany ?? (rawSite.client || undefined),
    siteAddress: rawSite.siteAddress ?? undefined,
    clientContact: rawSite.clientContact ?? undefined,
  };
}

function normaliseWorkspacePayload(input: WorkspaceData): WorkspaceData {
  return {
    ...input,
    sites: input.sites.map(normaliseSite),
    tickets: input.tickets.map(normaliseTicket),
    dailyLogs: Array.isArray(input.dailyLogs) ? input.dailyLogs : [],
  };
}

export class OakwayDataStore {
  private storage: StorageAdapter;

  constructor(storage?: StorageAdapter) {
    this.storage = storage ?? getDefaultStorage();
  }

  clearLegacyCaches(): void {
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      try {
        this.storage.removeItem(legacyKey);
      } catch {
        // Ignore storage errors cleanly
      }
    }
  }

  loadWorkspace(): WorkspaceData {
    this.clearLegacyCaches();
    try {
      const raw = this.storage.getItem(WORKSPACE_STORAGE_KEY);
      if (!raw) {
        const baseline = cloneInitialWorkspace();
        return this.saveWorkspace(baseline);
      }
      const parsed: unknown = JSON.parse(raw);
      if (validateWorkspacePayload(parsed)) {
        const isEmptyCache = parsed.sites.length === 0 && parsed.tickets.length === 0;
        if (!isEmptyCache) {
          return normaliseWorkspacePayload(parsed);
        }
      }
    } catch {
      // Fall back to verified historical baseline if storage is missing or malformed
    }
    const baseline = cloneInitialWorkspace();
    return this.saveWorkspace(baseline);
  }

  saveWorkspace(data: WorkspaceData): WorkspaceData {
    const stamped: WorkspaceData = {
      ...data,
      version: 4,
      lastModified: new Date().toISOString(),
    };
    try {
      this.storage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(stamped));
    } catch {
      // Ignore storage quota errors cleanly
    }
    return stamped;
  }

  resetWorkspace(): WorkspaceData {
    this.clearLegacyCaches();
    const baseline = cloneInitialWorkspace();
    return this.saveWorkspace(baseline);
  }

  exportWorkspaceJson(data: WorkspaceData): string {
    return JSON.stringify(data, null, 2);
  }

  importWorkspaceJson(
    rawJson: string
  ): { ok: true; data: WorkspaceData } | { ok: false; error: string } {
    try {
      const parsed: unknown = JSON.parse(rawJson);
      if (!validateWorkspacePayload(parsed)) {
        return {
          ok: false,
          error:
            'Invalid workspace schema. Expected Oakway OpsHub JSON with sites, tickets, commissioningItems, auditLogs, reportNotes, and mdFeedback.',
        };
      }
      const saved = this.saveWorkspace(normaliseWorkspacePayload(parsed));
      return { ok: true, data: saved };
    } catch {
      return {
        ok: false,
        error: 'Unable to parse JSON. Please check the file syntax and try again.',
      };
    }
  }

  createSite(
    current: WorkspaceData,
    input: {
      name: string;
      shortName: string;
      client: string;
      clientCompany?: string;
      siteAddress?: string;
      clientContact?: string;
      location: string;
      stage: SiteProject['stage'];
      leadEngineer: SystemActor;
      externalReference: string;
      targetHandover: string;
      applyShuttleTemplate: boolean;
    },
    actor: SystemActor
  ): { workspace: WorkspaceData; site: SiteProject } {
    const now = new Date().toISOString();
    const id = `site-${Date.now()}`;
    const code = deriveSiteCode(input.shortName || input.name, current.sites);
    const resolvedClientCompany = (input.clientCompany || input.client).trim();
    const site: SiteProject = {
      id,
      code,
      name: input.name.trim(),
      shortName: (input.shortName || input.name).trim(),
      client: resolvedClientCompany || 'Oakway Storage Client',
      clientCompany: resolvedClientCompany || undefined,
      siteAddress: input.siteAddress?.trim() || undefined,
      clientContact: input.clientContact?.trim() || undefined,
      location: input.location.trim() || 'United Kingdom',
      stage: input.stage,
      leadEngineer: input.leadEngineer || DEFAULT_FIELD_ENGINEER,
      externalReference: input.externalReference.trim(),
      targetHandover: input.targetHandover.trim() || 'TBC',
      createdAt: now,
    };

    const newChecks = input.applyShuttleTemplate
      ? createTemplateCommissioningItems(id, actor)
      : [];

    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      siteId: id,
      entityType: 'site',
      timestamp: now,
      actor,
      action: `Created project "${site.shortName}" (${site.stage})${
        input.applyShuttleTemplate ? ' with Pallet Shuttle Commissioning Template (11 checks)' : ''
      }.`,
    };

    const next = this.saveWorkspace({
      ...current,
      sites: [...current.sites, site],
      commissioningItems: [...current.commissioningItems, ...newChecks],
      reportNotes: {
        ...current.reportNotes,
        [id]: current.reportNotes[id] ?? '',
      },
      auditLogs: [auditEntry, ...current.auditLogs],
    });

    return { workspace: next, site };
  }

  createTicket(
    current: WorkspaceData,
    input: {
      siteId: string;
      title: string;
      domain: EngineeringDomain;
      priority: Ticket['priority'];
      status: Ticket['status'];
      blockerOwner: Ticket['blockerOwner'];
      assignee: SystemActor;
      loggedBy?: SystemActor;
      externalReference?: string;
      pushbackRisk: boolean;
      clientVisible?: boolean;
      clientSummary?: string;
      internalNotes?: string;
      description: string;
      rootCause?: string;
      correctiveAction?: string;
    },
    actor: SystemActor
  ): { workspace: WorkspaceData; ticket: Ticket } {
    const now = new Date().toISOString();
    const site = current.sites.find((s) => s.id === input.siteId) ?? current.sites[0];
    const siteCode = site ? site.code : 'OPS';
    const siteId = site ? site.id : input.siteId;
    const id = generateNextTicketId(siteCode, current.tickets);
    const loggedBy: SystemActor = input.loggedBy ?? DEFAULT_FIELD_ENGINEER;
    const cleanSummary = (input.clientSummary ?? input.description ?? '').trim();

    const ticket: Ticket = {
      id,
      siteId,
      title: input.title.trim(),
      domain: input.domain,
      status: input.status,
      priority: input.priority,
      blockerOwner: input.blockerOwner,
      loggedBy,
      assignee: input.assignee,
      reviewSignOffBy: MANAGING_DIRECTOR,
      signedOffAt: input.status === 'Signed Off' ? now : undefined,
      externalReference: (input.externalReference ?? '').trim(),
      pushbackRisk: input.pushbackRisk,
      clientVisible: typeof input.clientVisible === 'boolean' ? input.clientVisible : true,
      clientSummary: cleanSummary,
      internalNotes: (input.internalNotes ?? '').trim(),
      description: input.description.trim() || cleanSummary,
      rootCause: (input.rootCause ?? '').trim(),
      correctiveAction: (input.correctiveAction ?? '').trim(),
      createdAt: now,
      updatedAt: now,
      evidencePhotos: [],
      notes: [],
    };

    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      siteId,
      ticketId: ticket.id,
      entityType: 'ticket',
      timestamp: now,
      actor,
      domain: ticket.domain,
      action: `Logged ${ticket.id}: "${ticket.title}" as ${ticket.status} (Priority: ${ticket.priority}, Owner: ${ticket.blockerOwner}${
        ticket.pushbackRisk ? ', High Pushback Risk' : ''
      })`,
    };

    const next = this.saveWorkspace({
      ...current,
      tickets: [ticket, ...current.tickets],
      auditLogs: [auditEntry, ...current.auditLogs],
    });

    return { workspace: next, ticket };
  }

  updateTicket(
    current: WorkspaceData,
    ticketId: string,
    patch: Partial<
      Pick<
        Ticket,
        | 'title'
        | 'domain'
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
    >,
    actor: SystemActor
  ): WorkspaceData {
    const now = new Date().toISOString();
    const existing = current.tickets.find((t) => t.id === ticketId);
    if (!existing) return current;

    const changes: string[] = [];
    if (patch.status && patch.status !== existing.status) {
      changes.push(`Status changed to ${patch.status}`);
    }
    if (patch.blockerOwner && patch.blockerOwner !== existing.blockerOwner) {
      changes.push(`Blocker owner set to ${patch.blockerOwner}`);
    }
    if (patch.assignee && patch.assignee !== existing.assignee) {
      changes.push(`Assigned to ${patch.assignee}`);
    }
    if (patch.priority && patch.priority !== existing.priority) {
      changes.push(`Priority changed to ${patch.priority}`);
    }
    if (
      typeof patch.externalReference === 'string' &&
      patch.externalReference !== existing.externalReference
    ) {
      changes.push('Updated External / On-Site Reference');
    }
    if (typeof patch.pushbackRisk === 'boolean' && patch.pushbackRisk !== existing.pushbackRisk) {
      changes.push(
        patch.pushbackRisk ? 'Flagged as High Pushback Risk' : 'Cleared Pushback Risk flag'
      );
    }
    if (
      typeof patch.clientVisible === 'boolean' &&
      patch.clientVisible !== existing.clientVisible
    ) {
      changes.push(
        patch.clientVisible
          ? 'Enabled Client Report visibility'
          : 'Hidden from Client Reports (Internal Only)'
      );
    }
    if (typeof patch.clientSummary === 'string' && patch.clientSummary !== existing.clientSummary) {
      changes.push('Updated Client-Facing Summary');
    }
    if (typeof patch.internalNotes === 'string' && patch.internalNotes !== existing.internalNotes) {
      changes.push('Updated Internal Oakway Notes');
    }
    if (typeof patch.rootCause === 'string' && patch.rootCause !== existing.rootCause) {
      changes.push('Updated Root Cause analysis');
    }
    if (
      typeof patch.correctiveAction === 'string' &&
      patch.correctiveAction !== existing.correctiveAction
    ) {
      changes.push('Updated Corrective Action');
    }
    if (typeof patch.description === 'string' && patch.description !== existing.description) {
      changes.push('Updated technical description');
    }

    if (changes.length === 0) return current;

    const updatedTicket: Ticket = {
      ...existing,
      ...patch,
      signedOffAt:
        patch.status === 'Signed Off'
          ? now
          : patch.status
          ? undefined
          : existing.signedOffAt,
      updatedAt: now,
    };

    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      siteId: existing.siteId,
      ticketId: existing.id,
      entityType: 'ticket',
      timestamp: now,
      actor,
      domain: updatedTicket.domain,
      action: `${changes.join('; ')} by ${actor}`,
    };

    return this.saveWorkspace({
      ...current,
      tickets: current.tickets.map((t) => (t.id === ticketId ? updatedTicket : t)),
      auditLogs: [auditEntry, ...current.auditLogs],
    });
  }

  addTicketNote(
    current: WorkspaceData,
    ticketId: string,
    text: string,
    actor: SystemActor
  ): WorkspaceData {
    const trimmed = text.trim();
    if (!trimmed) return current;
    const now = new Date().toISOString();
    const existing = current.tickets.find((t) => t.id === ticketId);
    if (!existing) return current;

    const updatedTicket: Ticket = {
      ...existing,
      updatedAt: now,
      notes: [
        ...existing.notes,
        {
          id: `note-${Date.now()}`,
          author: actor,
          timestamp: now,
          text: trimmed,
        },
      ],
    };

    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      siteId: existing.siteId,
      ticketId: existing.id,
      entityType: 'ticket',
      timestamp: now,
      actor,
      domain: existing.domain,
      action: `Field note added on ${existing.id}: "${trimmed.slice(0, 72)}${
        trimmed.length > 72 ? '…' : ''
      }"`,
    };

    return this.saveWorkspace({
      ...current,
      tickets: current.tickets.map((t) => (t.id === ticketId ? updatedTicket : t)),
      auditLogs: [auditEntry, ...current.auditLogs],
    });
  }

  addTicketEvidencePhoto(
    current: WorkspaceData,
    ticketId: string,
    photo: { dataUrl: string; tag: EvidencePhotoTag; caption?: string },
    actor: SystemActor
  ): WorkspaceData {
    const now = new Date().toISOString();
    const existing = current.tickets.find((t) => t.id === ticketId);
    if (!existing) return current;

    const newPhoto: EvidencePhoto = {
      id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      dataUrl: photo.dataUrl,
      tag: photo.tag,
      caption: photo.caption?.trim() || undefined,
      timestamp: now,
      uploadedBy: actor,
    };

    const updatedTicket: Ticket = {
      ...existing,
      updatedAt: now,
      evidencePhotos: [...(existing.evidencePhotos ?? []), newPhoto],
    };

    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      siteId: existing.siteId,
      ticketId: existing.id,
      entityType: 'ticket',
      timestamp: now,
      actor,
      domain: existing.domain,
      action: `Attached ${photo.tag} photo${
        newPhoto.caption ? ` ("${newPhoto.caption}")` : ''
      } on ${existing.id}`,
    };

    return this.saveWorkspace({
      ...current,
      tickets: current.tickets.map((t) => (t.id === ticketId ? updatedTicket : t)),
      auditLogs: [auditEntry, ...current.auditLogs],
    });
  }

  removeTicketEvidencePhoto(
    current: WorkspaceData,
    ticketId: string,
    photoId: string,
    actor: SystemActor
  ): WorkspaceData {
    const now = new Date().toISOString();
    const existing = current.tickets.find((t) => t.id === ticketId);
    if (!existing) return current;

    const updatedTicket: Ticket = {
      ...existing,
      updatedAt: now,
      evidencePhotos: (existing.evidencePhotos ?? []).filter((p) => p.id !== photoId),
    };

    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      siteId: existing.siteId,
      ticketId: existing.id,
      entityType: 'ticket',
      timestamp: now,
      actor,
      domain: existing.domain,
      action: `Removed an evidence photo from ${existing.id}`,
    };

    return this.saveWorkspace({
      ...current,
      tickets: current.tickets.map((t) => (t.id === ticketId ? updatedTicket : t)),
      auditLogs: [auditEntry, ...current.auditLogs],
    });
  }

  saveTicketClientSignOff(
    current: WorkspaceData,
    ticketId: string,
    input: Omit<ClientSignOff, 'signedAt'>,
    actor: SystemActor
  ): WorkspaceData {
    const now = new Date().toISOString();
    const existing = current.tickets.find((t) => t.id === ticketId);
    if (!existing) return current;

    const signOff: ClientSignOff = {
      signerName: input.signerName.trim(),
      signerRole: input.signerRole?.trim() || undefined,
      signatureDataUrl: input.signatureDataUrl,
      signedAt: now,
    };

    const updatedTicket: Ticket = {
      ...existing,
      updatedAt: now,
      clientSignOff: signOff,
    };

    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      siteId: existing.siteId,
      ticketId: existing.id,
      entityType: 'ticket',
      timestamp: now,
      actor,
      domain: existing.domain,
      action: `Captured on-site digital sign-off from ${signOff.signerName}${
        signOff.signerRole ? ` (${signOff.signerRole})` : ''
      } on ${existing.id}`,
    };

    return this.saveWorkspace({
      ...current,
      tickets: current.tickets.map((t) => (t.id === ticketId ? updatedTicket : t)),
      auditLogs: [auditEntry, ...current.auditLogs],
    });
  }

  clearTicketClientSignOff(
    current: WorkspaceData,
    ticketId: string,
    actor: SystemActor
  ): WorkspaceData {
    const now = new Date().toISOString();
    const existing = current.tickets.find((t) => t.id === ticketId);
    if (!existing || !existing.clientSignOff) return current;

    const updatedTicket: Ticket = {
      ...existing,
      updatedAt: now,
      clientSignOff: undefined,
    };

    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      siteId: existing.siteId,
      ticketId: existing.id,
      entityType: 'ticket',
      timestamp: now,
      actor,
      domain: existing.domain,
      action: `Cleared on-site client sign-off on ${existing.id} for re-capture`,
    };

    return this.saveWorkspace({
      ...current,
      tickets: current.tickets.map((t) => (t.id === ticketId ? updatedTicket : t)),
      auditLogs: [auditEntry, ...current.auditLogs],
    });
  }

  cycleMatrixCheckStatus(
    current: WorkspaceData,
    checkId: string,
    actor: SystemActor
  ): WorkspaceData {
    const now = new Date().toISOString();
    const target = current.commissioningItems.find((c) => c.id === checkId);
    if (!target) return current;

    const nextStatus = getNextMatrixStatus(target.status);
    const updatedItem: CommissioningItem = {
      ...target,
      status: nextStatus,
      verifiedBy: nextStatus === 'MD Signed Off' ? MANAGING_DIRECTOR : actor,
      lastUpdated: now,
    };

    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      siteId: target.siteId,
      entityType: 'commissioning',
      timestamp: now,
      actor,
      domain: target.domain,
      action: `Commissioning check "${target.item}" set to ${nextStatus}.`,
    };

    return this.saveWorkspace({
      ...current,
      commissioningItems: current.commissioningItems.map((c) =>
        c.id === checkId ? updatedItem : c
      ),
      auditLogs: [auditEntry, ...current.auditLogs],
    });
  }

  addMatrixCheck(
    current: WorkspaceData,
    input: { siteId: string; domain: EngineeringDomain; item: string; targetSpec: string },
    actor: SystemActor
  ): WorkspaceData {
    const now = new Date().toISOString();
    const newItem: CommissioningItem = {
      id: `chk-${Date.now()}`,
      siteId: input.siteId,
      domain: input.domain,
      item: input.item.trim(),
      targetSpec: input.targetSpec.trim() || 'Verify to Oakway SAT baseline',
      status: 'Pending',
      verifiedBy: actor,
      lastUpdated: now,
    };

    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      siteId: input.siteId,
      entityType: 'commissioning',
      timestamp: now,
      actor,
      domain: input.domain,
      action: `Added commissioning check "${newItem.item}".`,
    };

    return this.saveWorkspace({
      ...current,
      commissioningItems: [...current.commissioningItems, newItem],
      auditLogs: [auditEntry, ...current.auditLogs],
    });
  }

  applyShuttleTemplateToSite(
    current: WorkspaceData,
    siteId: string,
    actor: SystemActor
  ): WorkspaceData {
    const existingItems = new Set(
      current.commissioningItems
        .filter((c) => c.siteId === siteId)
        .map((c) => c.item.toLowerCase())
    );
    const freshChecks = createTemplateCommissioningItems(siteId, actor).filter(
      (c) => !existingItems.has(c.item.toLowerCase())
    );
    if (freshChecks.length === 0) return current;

    const now = new Date().toISOString();
    const site = current.sites.find((s) => s.id === siteId);
    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      siteId,
      entityType: 'commissioning',
      timestamp: now,
      actor,
      action: `Applied Pallet Shuttle Commissioning Template (${freshChecks.length} checks added) to ${
        site?.shortName ?? 'site'
      }.`,
    };

    return this.saveWorkspace({
      ...current,
      commissioningItems: [...current.commissioningItems, ...freshChecks],
      auditLogs: [auditEntry, ...current.auditLogs],
    });
  }

  deleteMatrixCheck(
    current: WorkspaceData,
    checkId: string,
    actor: SystemActor
  ): WorkspaceData {
    const target = current.commissioningItems.find((c) => c.id === checkId);
    if (!target) return current;

    const now = new Date().toISOString();
    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      siteId: target.siteId,
      entityType: 'commissioning',
      timestamp: now,
      actor,
      domain: target.domain,
      action: `Removed commissioning check "${target.item}".`,
    };

    return this.saveWorkspace({
      ...current,
      commissioningItems: current.commissioningItems.filter((c) => c.id !== checkId),
      auditLogs: [auditEntry, ...current.auditLogs],
    });
  }

  clearSiteMatrixChecks(
    current: WorkspaceData,
    siteId: string,
    actor: SystemActor
  ): WorkspaceData {
    const removedCount = current.commissioningItems.filter((c) => c.siteId === siteId).length;
    if (removedCount === 0) return current;

    const now = new Date().toISOString();
    const site = current.sites.find((s) => s.id === siteId);
    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      siteId,
      entityType: 'commissioning',
      timestamp: now,
      actor,
      action: `Cleared ${removedCount} commissioning matrix check${removedCount === 1 ? '' : 's'} on ${
        site?.shortName ?? 'site'
      }.`,
    };

    return this.saveWorkspace({
      ...current,
      commissioningItems: current.commissioningItems.filter((c) => c.siteId !== siteId),
      auditLogs: [auditEntry, ...current.auditLogs],
    });
  }

  updateReportNotes(
    current: WorkspaceData,
    scopeKey: string,
    notes: string,
    actor: SystemActor
  ): WorkspaceData {
    const now = new Date().toISOString();
    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      siteId: scopeKey === 'all' ? undefined : scopeKey,
      entityType: 'report',
      timestamp: now,
      actor,
      action: 'Updated System Architecture & Automation Report notes.',
    };

    return this.saveWorkspace({
      ...current,
      reportNotes: {
        ...current.reportNotes,
        [scopeKey]: notes,
      },
      auditLogs: [auditEntry, ...current.auditLogs],
    });
  }

  addFeedbackNote(
    current: WorkspaceData,
    input: Pick<MdFeedbackNote, 'module' | 'priority' | 'note'>,
    actor: SystemActor = MANAGING_DIRECTOR
  ): WorkspaceData {
    const now = new Date().toISOString();
    const newNote: MdFeedbackNote = {
      id: `fb-${Date.now()}`,
      module: input.module,
      priority: input.priority,
      status: 'Logged',
      author: actor,
      note: input.note.trim(),
      createdAt: now,
    };
    return this.saveWorkspace({
      ...current,
      mdFeedback: [newNote, ...current.mdFeedback],
    });
  }

  cycleFeedbackStatus(current: WorkspaceData, noteId: string): WorkspaceData {
    const order: MdFeedbackNote['status'][] = ['Logged', 'Planned', 'Done'];
    return this.saveWorkspace({
      ...current,
      mdFeedback: current.mdFeedback.map((item) => {
        if (item.id !== noteId) return item;
        const next = order[(order.indexOf(item.status) + 1) % order.length];
        return { ...item, status: next };
      }),
    });
  }

  deleteFeedbackNote(current: WorkspaceData, noteId: string): WorkspaceData {
    return this.saveWorkspace({
      ...current,
      mdFeedback: current.mdFeedback.filter((item) => item.id !== noteId),
    });
  }

  createDailyLog(
    current: WorkspaceData,
    input: {
      date: string;
      siteId: string;
      category: DailyLogCategory;
      hoursSpent?: number;
      summary: string;
      nextSteps?: string;
    },
    actor: SystemActor = DEFAULT_FIELD_ENGINEER
  ): { workspace: WorkspaceData; entry: DailyLogEntry } {
    const now = new Date().toISOString();
    const existingLogs = current.dailyLogs ?? [];
    const id = generateNextDailyLogId(existingLogs);
    const parsedHours =
      typeof input.hoursSpent === 'number' && Number.isFinite(input.hoursSpent) && input.hoursSpent > 0
        ? Math.round(input.hoursSpent * 10) / 10
        : undefined;

    const entry: DailyLogEntry = {
      id,
      date: input.date.trim() || now.slice(0, 10),
      siteId: input.siteId,
      category: input.category,
      hoursSpent: parsedHours,
      summary: input.summary.trim(),
      nextSteps: input.nextSteps?.trim() ? input.nextSteps.trim() : undefined,
      loggedBy: DEFAULT_FIELD_ENGINEER,
      createdAt: now,
    };

    const siteName =
      current.sites.find((s) => s.id === input.siteId)?.shortName ?? 'Site';

    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      siteId: input.siteId,
      entityType: 'dailyLog',
      timestamp: now,
      actor,
      action: `Logged ${entry.id} (${entry.category}${
        entry.hoursSpent ? ` · ${entry.hoursSpent}h` : ''
      }) on ${siteName}: "${entry.summary.slice(0, 72)}${entry.summary.length > 72 ? '…' : ''}"`,
    };

    const next = this.saveWorkspace({
      ...current,
      dailyLogs: [entry, ...existingLogs],
      auditLogs: [auditEntry, ...current.auditLogs],
    });

    return { workspace: next, entry };
  }

  deleteDailyLog(current: WorkspaceData, logId: string): WorkspaceData {
    return this.saveWorkspace({
      ...current,
      dailyLogs: (current.dailyLogs ?? []).filter((item) => item.id !== logId),
    });
  }
}

export const DEFAULT_SITE_ID = 'site-campbeltown';

export function resolveSelectedSiteId(
  candidateSiteId: string | null | undefined,
  sites: SiteProject[]
): string {
  if (candidateSiteId === 'all') return 'all';
  if (candidateSiteId && sites.some((s) => s.id === candidateSiteId)) {
    return candidateSiteId;
  }
  if (sites.some((s) => s.id === DEFAULT_SITE_ID)) {
    return DEFAULT_SITE_ID;
  }
  return sites[0]?.id ?? 'all';
}

export const dataStore = new OakwayDataStore();

export function loadWorkspaceData(): WorkspaceData {
  return dataStore.loadWorkspace();
}

