import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { INITIAL_WORKSPACE_DATA } from '../data/initialData';
import { DEFAULT_FIELD_ENGINEER, MANAGING_DIRECTOR, WorkspaceData } from '../types';
import {
  DEFAULT_SITE_ID,
  LEGACY_STORAGE_KEYS,
  OakwayDataStore,
  resolveSelectedSiteId,
  StorageAdapter,
  validateWorkspacePayload,
  WORKSPACE_STORAGE_KEY,
} from './dataStore';

function createMemoryStorage(initialEntries: Record<string, string> = {}): StorageAdapter & {
  dump: () => Record<string, string>;
} {
  const map = new Map<string, string>(Object.entries(initialEntries));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
    dump: () => Object.fromEntries(map.entries()),
  };
}

describe('OakwayDataStore Cache Reset, Empty-Cache Guard & Verified Live v4 Baseline', () => {
  it('wipes legacy v1/v2/v3 localStorage keys on boot and boots into live v4 verified dataset', () => {
    const storage = createMemoryStorage({
      oakway_opshub_v1: '{"legacy":"dummy"}',
      oakway_opshub_workspace_v1: '{"sites":[{"id":"fake"}]}',
      oakway_opshub_clean_v2: '{"version":2,"sites":[]}',
      oakway_opshub_live_v3: '{"version":3,"sites":[],"tickets":[]}',
    });

    const store = new OakwayDataStore(storage);
    const loaded = store.loadWorkspace();

    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      assert.equal(storage.getItem(legacyKey), null);
    }

    assert.equal(WORKSPACE_STORAGE_KEY, 'oakway_opshub_live_v4');
    assert.ok(LEGACY_STORAGE_KEYS.includes('oakway_opshub_live_v3'));
    assert.ok(storage.getItem(WORKSPACE_STORAGE_KEY));
    assert.equal(loaded.version, 4);
    assert.equal(loaded.sites.length, 3);
    assert.equal(loaded.tickets.length, 12);
    assert.equal(loaded.commissioningItems.length, 12);
    assert.equal(loaded.dailyLogs.length, 16);
    assert.ok(loaded.auditLogs.length >= 25);
    assert.ok(loaded.reportNotes['site-campbeltown'].length > 0);
    assert.deepEqual(loaded.mdFeedback, []);
  });

  it('discards empty or malformed oakway_opshub_live_v4 cache and self-heals to INITIAL_WORKSPACE_DATA', () => {
    const emptyCache = JSON.stringify({
      version: 4,
      sites: [],
      tickets: [],
      commissioningItems: [],
      dailyLogs: [],
      auditLogs: [],
      reportNotes: {},
      mdFeedback: [],
      lastModified: '2026-11-27T00:00:00.000Z',
    });

    const storageEmpty = createMemoryStorage({ [WORKSPACE_STORAGE_KEY]: emptyCache });
    const storeEmpty = new OakwayDataStore(storageEmpty);
    const healed = storeEmpty.loadWorkspace();

    assert.equal(healed.sites.length, 3);
    assert.equal(healed.tickets.length, 12);
    assert.equal(healed.commissioningItems.length, 12);
    assert.equal(healed.dailyLogs.length, 16);

    // Persisted healed clone back to storage
    const persisted = JSON.parse(storageEmpty.getItem(WORKSPACE_STORAGE_KEY) || '{}');
    assert.equal(persisted.sites.length, 3);
    assert.equal(persisted.tickets.length, 12);

    // Malformed JSON also heals cleanly
    const storageBroken = createMemoryStorage({ [WORKSPACE_STORAGE_KEY]: '{broken-json' });
    const healedBroken = new OakwayDataStore(storageBroken).loadWorkspace();
    assert.equal(healedBroken.sites.length, 3);
    assert.equal(healedBroken.tickets.length, 12);
  });

  it('enforces exact siteId referential integrity and resolveSelectedSiteId fallback', () => {
    const validSiteIds = new Set(INITIAL_WORKSPACE_DATA.sites.map((s) => s.id));
    assert.deepEqual([...validSiteIds].sort(), [
      'site-campbeltown',
      'site-djl',
      'site-oakway-rd',
    ]);

    for (const ticket of INITIAL_WORKSPACE_DATA.tickets) {
      assert.ok(validSiteIds.has(ticket.siteId), `Invalid ticket.siteId: ${ticket.siteId}`);
    }
    for (const item of INITIAL_WORKSPACE_DATA.commissioningItems) {
      assert.ok(validSiteIds.has(item.siteId), `Invalid matrix.siteId: ${item.siteId}`);
    }
    for (const log of INITIAL_WORKSPACE_DATA.dailyLogs) {
      assert.ok(validSiteIds.has(log.siteId), `Invalid dailyLog.siteId: ${log.siteId}`);
    }

    assert.equal(
      resolveSelectedSiteId(DEFAULT_SITE_ID, INITIAL_WORKSPACE_DATA.sites),
      'site-campbeltown'
    );
    assert.equal(resolveSelectedSiteId('all', INITIAL_WORKSPACE_DATA.sites), 'all');
    assert.equal(
      resolveSelectedSiteId('stale-removed-site', INITIAL_WORKSPACE_DATA.sites),
      'site-campbeltown'
    );
    assert.equal(
      resolveSelectedSiteId('site-djl', INITIAL_WORKSPACE_DATA.sites),
      'site-djl'
    );
    assert.equal(resolveSelectedSiteId('any-id', []), 'all');
  });

  it('resets workspace cleanly back to INITIAL_WORKSPACE_DATA', () => {
    const storage = createMemoryStorage();
    const store = new OakwayDataStore(storage);
    let ws = store.loadWorkspace();

    const created = store.createSite(
      ws,
      {
        name: 'New Test Bond',
        shortName: 'Test Bond',
        client: 'Pointer Group',
        location: 'Argyll, Scotland',
        stage: 'Active Commissioning',
        leadEngineer: DEFAULT_FIELD_ENGINEER,
        externalReference: 'Warehouse 3 access',
        targetHandover: 'June 2026',
        applyShuttleTemplate: true,
      },
      DEFAULT_FIELD_ENGINEER
    );
    ws = created.workspace;
    assert.equal(ws.sites.length, INITIAL_WORKSPACE_DATA.sites.length + 1);
    assert.equal(ws.commissioningItems.length, INITIAL_WORKSPACE_DATA.commissioningItems.length + 11);

    const reset = store.resetWorkspace();
    assert.equal(reset.sites.length, INITIAL_WORKSPACE_DATA.sites.length);
    assert.equal(reset.tickets.length, INITIAL_WORKSPACE_DATA.tickets.length);
    assert.equal(reset.commissioningItems.length, INITIAL_WORKSPACE_DATA.commissioningItems.length);
    assert.equal(reset.dailyLogs.length, INITIAL_WORKSPACE_DATA.dailyLogs.length);
    assert.equal(reset.auditLogs.length, INITIAL_WORKSPACE_DATA.auditLogs.length);
    assert.deepEqual(reset.reportNotes, INITIAL_WORKSPACE_DATA.reportNotes);
    assert.equal(reset.mdFeedback.length, 0);
  });
});

describe('OakwayDataStore Site, Ticket & Audit Workflows', () => {
  it('creates a site with optional Pallet Shuttle template checks and logs an audit entry', () => {
    const storage = createMemoryStorage();
    const store = new OakwayDataStore(storage);
    const ws = store.loadWorkspace();

    const { workspace, site } = store.createSite(
      ws,
      {
        name: 'Northampton Bond – Shuttle Commissioning',
        shortName: 'Northampton Bond',
        client: 'Oakway Client',
        location: 'Northampton, UK',
        stage: 'Active Commissioning',
        leadEngineer: 'Kamil Kopec',
        externalReference: 'Site gatehouse contact',
        targetHandover: 'Q3 2026',
        applyShuttleTemplate: true,
      },
      'Kamil Kopec'
    );

    assert.equal(site.code, 'NB');
    assert.equal(site.leadEngineer, 'Kamil Kopec');
    assert.equal(site.externalReference, 'Site gatehouse contact');
    assert.equal(workspace.commissioningItems.length, ws.commissioningItems.length + 11);
    assert.equal(workspace.auditLogs.length, ws.auditLogs.length + 1);
    assert.equal(workspace.auditLogs[0].actor, 'Kamil Kopec');
    assert.equal(workspace.auditLogs[0].entityType, 'site');
  });

  it('creates tickets defaulting Logged By to Kamil Kopec and Review/Sign-Off to Alvin Clarke', () => {
    const storage = createMemoryStorage();
    const store = new OakwayDataStore(storage);
    const { workspace: ws1, site } = store.createSite(
      store.loadWorkspace(),
      {
        name: 'Witchburn Site',
        shortName: 'Witchburn',
        client: 'Client',
        location: 'UK',
        stage: 'Site Assessment & Prep',
        leadEngineer: 'Kamil Kopec',
        externalReference: '',
        targetHandover: 'TBC',
        applyShuttleTemplate: false,
      },
      'Kamil Kopec'
    );

    const { workspace: ws2, ticket } = store.createTicket(
      ws1,
      {
        siteId: site.id,
        title: 'Encoder drift on rack aisle 2',
        domain: 'Sensors & Encoders',
        priority: 'Critical',
        status: 'Open',
        blockerOwner: 'PLC / Automation Dev',
        assignee: 'Kamil Kopec',
        externalReference: 'On-site maintenance lead notified',
        pushbackRisk: true,
        description: 'Observed 9mm cumulative offset after 12 cycles.',
      },
      'Kamil Kopec'
    );

    assert.equal(ticket.id, 'WI-001');
    assert.equal(ticket.loggedBy, 'Kamil Kopec');
    assert.equal(ticket.reviewSignOffBy, 'Alvin Clarke');
    assert.equal(ticket.assignee, 'Kamil Kopec');
    assert.equal(ticket.externalReference, 'On-site maintenance lead notified');
    assert.equal(ticket.signedOffAt, undefined);
    assert.equal(ws2.auditLogs[0].ticketId, 'WI-001');

    // MD signs off the ticket
    const ws3 = store.updateTicket(
      ws2,
      ticket.id,
      { status: 'Signed Off', assignee: MANAGING_DIRECTOR },
      MANAGING_DIRECTOR
    );

    const signedTicket = ws3.tickets.find((t) => t.id === ticket.id);
    assert.equal(signedTicket?.status, 'Signed Off');
    assert.ok(signedTicket?.signedOffAt);
    assert.equal(ws3.auditLogs[0].actor, 'Alvin Clarke');
    assert.match(ws3.auditLogs[0].action, /Status changed to Signed Off/);
  });

  it('persists scoped report notes and validates JSON export/import round-trip', () => {
    const storage = createMemoryStorage();
    const store = new OakwayDataStore(storage);
    let ws = store.loadWorkspace();
    const { workspace: ws1, site } = store.createSite(
      ws,
      {
        name: 'Oakway R&D Lab',
        shortName: 'Oakway R&D',
        client: 'Oakway Storage',
        location: 'Glasgow, UK',
        stage: 'Ongoing R&D',
        leadEngineer: 'Kamil Kopec',
        externalReference: '',
        targetHandover: 'Ongoing',
        applyShuttleTemplate: false,
      },
      'Kamil Kopec'
    );

    ws = store.updateReportNotes(
      ws1,
      site.id,
      'CODESYS diagnostic harness verified on bench shuttle.',
      'Kamil Kopec'
    );
    assert.equal(ws.reportNotes[site.id], 'CODESYS diagnostic harness verified on bench shuttle.');

    const exported = store.exportWorkspaceJson(ws);
    const imported = store.importWorkspaceJson(exported);
    assert.equal(imported.ok, true);
    if (imported.ok) {
      assert.equal(imported.data.sites.length, ws.sites.length);
      assert.equal(
        imported.data.reportNotes[site.id],
        'CODESYS diagnostic harness verified on bench shuttle.'
      );
    }

    // Reject malformed payloads cleanly
    const badJson = store.importWorkspaceJson('{not valid json');
    assert.equal(badJson.ok, false);

    const legacyV1Schema = store.importWorkspaceJson(
      JSON.stringify({ sites: [], tickets: [], checks: [], mdFeedback: [] })
    );
    assert.equal(legacyV1Schema.ok, false);

    const validEmptyPayload: WorkspaceData = {
      version: 2,
      sites: [],
      tickets: [],
      commissioningItems: [],
      dailyLogs: [],
      auditLogs: [],
      reportNotes: {},
      mdFeedback: [],
      lastModified: '2026-05-01T10:00:00.000Z',
    };
    assert.equal(validateWorkspacePayload(validEmptyPayload), true);

    // Existing v2 JSON without dailyLogs loads safely with dailyLogs: [] fallback
    const legacyV2WithoutDailyLogs = JSON.stringify({
      version: 2,
      sites: [],
      tickets: [],
      commissioningItems: [],
      auditLogs: [],
      reportNotes: {},
      mdFeedback: [],
      lastModified: '2026-05-01T10:00:00.000Z',
    });
    const fallbackImport = store.importWorkspaceJson(legacyV2WithoutDailyLogs);
    assert.equal(fallbackImport.ok, true);
    if (fallbackImport.ok) {
      assert.deepEqual(fallbackImport.data.dailyLogs, []);
    }
  });

  it('creates and deletes Daily Site Log entries cleanly with chronological audit logging', () => {
    const storage = createMemoryStorage();
    const store = new OakwayDataStore(storage);
    const { workspace: ws1, site } = store.createSite(
      store.loadWorkspace(),
      {
        name: 'Campbeltown Bond',
        shortName: 'Campbeltown Bond',
        client: 'Pointer Group',
        location: 'Argyll, Scotland',
        stage: 'Active Commissioning',
        leadEngineer: 'Kamil Kopec',
        externalReference: '',
        targetHandover: 'Q3 2026',
        applyShuttleTemplate: false,
      },
      'Kamil Kopec'
    );

    const { workspace: ws2, entry } = store.createDailyLog(
      ws1,
      {
        date: '2026-05-05',
        siteId: site.id,
        category: 'Calibration & Testing',
        hoursSpent: 8.5,
        summary: 'Tuned hydraulic proportional valve ramp timing under loaded pallet.',
        nextSteps: 'Verify thermal drift after 4-hour soak.',
      },
      'Kamil Kopec'
    );

    assert.equal(entry.id, 'LOG-017');
    assert.equal(entry.loggedBy, 'Kamil Kopec');
    assert.equal(entry.hoursSpent, 8.5);
    assert.equal(ws2.dailyLogs.length, ws1.dailyLogs.length + 1);
    assert.equal(ws2.auditLogs[0].entityType, 'dailyLog');

    const ws3 = store.deleteDailyLog(ws2, entry.id);
    assert.equal(ws3.dailyLogs.length, ws1.dailyLogs.length);
  });

  it('persists site client metadata, dual-layer ticket fields, Before/After photos, and on-site digital sign-off', () => {
    const storage = createMemoryStorage();
    const store = new OakwayDataStore(storage);
    const { workspace: ws1, site } = store.createSite(
      store.loadWorkspace(),
      {
        name: 'Campbeltown Bond – Phase 2',
        shortName: 'Campbeltown Bond',
        client: 'Pointer Group',
        clientCompany: 'Pointer Group Logistics Ltd',
        siteAddress: 'Unit 4, Bond Industrial Park, Argyll PA28',
        clientContact: 'Ian MacLeod',
        location: 'Argyll, Scotland',
        stage: 'Active Commissioning',
        leadEngineer: 'Kamil Kopec',
        externalReference: '',
        targetHandover: 'Q3 2026',
        applyShuttleTemplate: false,
      },
      'Kamil Kopec'
    );

    assert.equal(site.clientCompany, 'Pointer Group Logistics Ltd');
    assert.equal(site.siteAddress, 'Unit 4, Bond Industrial Park, Argyll PA28');
    assert.equal(site.clientContact, 'Ian MacLeod');

    const { workspace: ws2, ticket } = store.createTicket(
      ws1,
      {
        siteId: site.id,
        title: 'Hydraulic manifold pressure stabilisation',
        domain: 'Hydraulics',
        priority: 'High',
        status: 'In Progress',
        blockerOwner: 'Oakway Field Ops',
        assignee: 'Kamil Kopec',
        pushbackRisk: true,
        clientVisible: true,
        clientSummary: 'Calibrated proportional valve and confirmed steady lift pressure.',
        internalNotes: 'INTERNAL_SECRET_PUSHBACK_CONTEXT',
        description: 'Hydraulic pressure calibration',
      },
      'Kamil Kopec'
    );

    assert.equal(ticket.clientVisible, true);
    assert.equal(ticket.clientSummary, 'Calibrated proportional valve and confirmed steady lift pressure.');
    assert.equal(ticket.internalNotes, 'INTERNAL_SECRET_PUSHBACK_CONTEXT');
    assert.deepEqual(ticket.evidencePhotos, []);

    const ws3 = store.addTicketEvidencePhoto(
      ws2,
      ticket.id,
      {
        dataUrl: 'data:image/png;base64,BEFORE_IMG',
        tag: 'Before / Issue',
        caption: 'Pressure gauge before tuning',
      },
      'Kamil Kopec'
    );
    const ws4 = store.addTicketEvidencePhoto(
      ws3,
      ticket.id,
      {
        dataUrl: 'data:image/png;base64,AFTER_IMG',
        tag: 'After / Verified',
        caption: 'Pressure gauge verified at 165 bar',
      },
      'Kamil Kopec'
    );

    const updatedTicket = ws4.tickets.find((t) => t.id === ticket.id)!;
    assert.equal(updatedTicket.evidencePhotos.length, 2);
    assert.equal(updatedTicket.evidencePhotos[0].tag, 'Before / Issue');
    assert.equal(updatedTicket.evidencePhotos[1].tag, 'After / Verified');

    const ws5 = store.saveTicketClientSignOff(
      ws4,
      ticket.id,
      {
        signerName: 'Ian MacLeod',
        signerRole: 'Warehouse Manager',
        signatureDataUrl: 'data:image/png;base64,CLIENT_SIG',
      },
      'Alvin Clarke'
    );
    const signedTicket = ws5.tickets.find((t) => t.id === ticket.id)!;
    assert.equal(signedTicket.clientSignOff?.signerName, 'Ian MacLeod');
    assert.equal(signedTicket.clientSignOff?.signerRole, 'Warehouse Manager');
    assert.ok(signedTicket.clientSignOff?.signedAt);

    const ws6 = store.clearTicketClientSignOff(ws5, ticket.id, 'Alvin Clarke');
    assert.equal(ws6.tickets.find((t) => t.id === ticket.id)?.clientSignOff, undefined);

    const photoToRemove = updatedTicket.evidencePhotos[0].id;
    const ws7 = store.removeTicketEvidencePhoto(ws6, ticket.id, photoToRemove, 'Kamil Kopec');
    assert.equal(ws7.tickets.find((t) => t.id === ticket.id)?.evidencePhotos.length, 1);
  });

  it('migrates legacy tickets with photos[] cleanly to evidencePhotos[] and clientVisible defaults on JSON import', () => {
    const storage = createMemoryStorage();
    const store = new OakwayDataStore(storage);
    const legacyJson = JSON.stringify({
      version: 2,
      sites: [
        {
          id: 's-legacy',
          code: 'LG',
          name: 'Legacy Site',
          shortName: 'Legacy Site',
          client: 'Legacy Client',
          location: 'UK',
          stage: 'Active Commissioning',
          leadEngineer: 'Kamil Kopec',
          externalReference: '',
          targetHandover: 'TBC',
          createdAt: '2026-04-01T09:00:00.000Z',
        },
      ],
      tickets: [
        {
          id: 'LG-001',
          siteId: 's-legacy',
          title: 'Legacy encoder check',
          domain: 'Sensors & Encoders',
          status: 'Open',
          priority: 'Medium',
          blockerOwner: 'Oakway Field Ops',
          loggedBy: 'Kamil Kopec',
          assignee: 'Kamil Kopec',
          reviewSignOffBy: 'Alvin Clarke',
          externalReference: '',
          pushbackRisk: false,
          description: 'Legacy description copied into clientSummary',
          rootCause: '',
          correctiveAction: '',
          createdAt: '2026-04-01T10:00:00.000Z',
          updatedAt: '2026-04-01T10:00:00.000Z',
          photos: [
            {
              id: 'old-p1',
              name: 'sensor.jpg',
              dataUrl: 'data:image/jpeg;base64,OLD',
              uploadedAt: '2026-04-01T11:00:00.000Z',
              uploadedBy: 'Kamil Kopec',
            },
          ],
          notes: [],
        },
      ],
      commissioningItems: [],
      auditLogs: [],
      reportNotes: {},
      mdFeedback: [],
      lastModified: '2026-04-01T11:00:00.000Z',
    });

    const imported = store.importWorkspaceJson(legacyJson);
    assert.equal(imported.ok, true);
    if (imported.ok) {
      const migrated = imported.data.tickets[0];
      assert.equal(migrated.clientVisible, true);
      assert.equal(migrated.clientSummary, 'Legacy description copied into clientSummary');
      assert.equal(migrated.internalNotes, '');
      assert.equal(migrated.evidencePhotos.length, 1);
      assert.equal(migrated.evidencePhotos[0].tag, 'Before / Issue');
      assert.equal(migrated.evidencePhotos[0].caption, 'sensor.jpg');
    }
  });

  it('deletes individual commissioning matrix checks and clears all checks for a site', () => {
    const storage = createMemoryStorage();
    const store = new OakwayDataStore(storage);
    const ws = store.loadWorkspace();
    const initialCount = ws.commissioningItems.filter((c) => c.siteId === 'site-campbeltown').length;
    assert.equal(initialCount, 12);

    const ws1 = store.deleteMatrixCheck(ws, 'cb-chk-01', 'Kamil Kopec');
    assert.equal(
      ws1.commissioningItems.filter((c) => c.siteId === 'site-campbeltown').length,
      11
    );
    assert.equal(ws1.auditLogs[0].entityType, 'commissioning');

    const ws2 = store.clearSiteMatrixChecks(ws1, 'site-campbeltown', 'Kamil Kopec');
    assert.equal(
      ws2.commissioningItems.filter((c) => c.siteId === 'site-campbeltown').length,
      0
    );

    // Reloading persists the cleared matrix because sites/tickets are still present
    const reloaded = store.loadWorkspace();
    assert.equal(
      reloaded.commissioningItems.filter((c) => c.siteId === 'site-campbeltown').length,
      0
    );
  });
});
