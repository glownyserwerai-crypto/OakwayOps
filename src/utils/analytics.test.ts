import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { INITIAL_WORKSPACE_DATA } from '../data/initialData';
import {
  AuditLogEntry,
  CommissioningItem,
  DailyLogEntry,
  DEFAULT_FIELD_ENGINEER,
  MANAGING_DIRECTOR,
  SiteProject,
  SYSTEM_ACTORS,
  Ticket,
} from '../types';
import {
  calculateBlockerAccountability,
  calculateDomainReadiness,
  calculateRagStatus,
  calculateReadiness,
  deriveSiteCode,
  filterTickets,
  formatFeedbackForMessaging,
  formatIsoDateUk,
  formatUkDate,
  formatUkDateTime,
  generateNextDailyLogId,
  generateNextTicketId,
  getNextMatrixStatus,
  getTicketAuditLogs,
  groupDailyLogsByDate,
  sortAuditLogsNewestFirst,
  sortDailyLogsChronologically,
} from './analytics';

function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 'CB-001',
    siteId: 'site-1',
    title: 'Sick laser alignment drift',
    domain: 'Sensors & Encoders',
    status: 'Open',
    priority: 'High',
    blockerOwner: 'Oakway Field Ops',
    loggedBy: DEFAULT_FIELD_ENGINEER,
    assignee: DEFAULT_FIELD_ENGINEER,
    reviewSignOffBy: MANAGING_DIRECTOR,
    externalReference: 'Bay 4 electrician coordination',
    pushbackRisk: false,
    clientVisible: true,
    clientSummary: 'Laser alignment check and recalibration on lane 4.',
    internalNotes: '',
    description: 'Laser distance offset detected on lane 4',
    rootCause: '',
    correctiveAction: '',
    createdAt: '2026-05-01T08:30:00.000Z',
    updatedAt: '2026-05-01T08:30:00.000Z',
    evidencePhotos: [],
    notes: [],
    ...overrides,
  };
}

function makeCheck(overrides: Partial<CommissioningItem> = {}): CommissioningItem {
  return {
    id: 'chk-1',
    siteId: 'site-1',
    domain: 'PLC / CODESYS',
    item: 'State Machine Boot Sequence',
    targetSpec: '< 12s cold start',
    status: 'Pending',
    verifiedBy: DEFAULT_FIELD_ENGINEER,
    lastUpdated: '2026-05-01T08:00:00.000Z',
    ...overrides,
  };
}

describe('Verified Historical Baseline (v4) & Actor Restrictions', () => {
  it('exports the verified Oct–Nov 2026 historical baseline with empty mdFeedback', () => {
    assert.equal(INITIAL_WORKSPACE_DATA.version, 4);
    assert.equal(INITIAL_WORKSPACE_DATA.sites.length, 3);
    assert.equal(INITIAL_WORKSPACE_DATA.tickets.length, 12);
    assert.equal(INITIAL_WORKSPACE_DATA.commissioningItems.length, 12);
    assert.equal(INITIAL_WORKSPACE_DATA.dailyLogs.length, 16);
    assert.ok(INITIAL_WORKSPACE_DATA.auditLogs.length >= 25);
    assert.ok(INITIAL_WORKSPACE_DATA.reportNotes['site-campbeltown'].includes('SM-G 24V DC 2.5 kW'));
    assert.deepEqual(INITIAL_WORKSPACE_DATA.mdFeedback, []);

    // All Oakway R&D tickets must strictly be clientVisible: false
    const rdTickets = INITIAL_WORKSPACE_DATA.tickets.filter((t) => t.siteId === 'site-oakway-rd');
    assert.equal(rdTickets.length, 3);
    for (const t of rdTickets) {
      assert.equal(t.clientVisible, false);
    }
  });

  it('restricts SYSTEM_ACTORS strictly to Kamil Kopec and Alvin Clarke across all records', () => {
    assert.deepEqual(SYSTEM_ACTORS, ['Kamil Kopec', 'Alvin Clarke']);
    assert.equal(DEFAULT_FIELD_ENGINEER, 'Kamil Kopec');
    assert.equal(MANAGING_DIRECTOR, 'Alvin Clarke');

    const allowed = new Set<string>(SYSTEM_ACTORS);
    for (const site of INITIAL_WORKSPACE_DATA.sites) {
      assert.ok(allowed.has(site.leadEngineer), `Unexpected site leadEngineer: ${site.leadEngineer}`);
    }
    for (const ticket of INITIAL_WORKSPACE_DATA.tickets) {
      assert.ok(allowed.has(ticket.loggedBy), `Unexpected loggedBy: ${ticket.loggedBy}`);
      assert.ok(allowed.has(ticket.assignee), `Unexpected assignee: ${ticket.assignee}`);
      assert.equal(ticket.reviewSignOffBy, 'Alvin Clarke');
    }
    for (const item of INITIAL_WORKSPACE_DATA.commissioningItems) {
      assert.ok(item.verifiedBy === '' || allowed.has(item.verifiedBy));
    }
    for (const log of INITIAL_WORKSPACE_DATA.dailyLogs) {
      assert.equal(log.loggedBy, 'Kamil Kopec');
    }
    for (const aud of INITIAL_WORKSPACE_DATA.auditLogs) {
      assert.ok(allowed.has(aud.actor), `Unexpected audit actor: ${aud.actor}`);
    }
  });
});

describe('Zero-Division Guards & Empty Workspace Analytics', () => {
  it('returns 0 readiness safely for empty check lists without NaN', () => {
    const readiness = calculateReadiness([]);
    assert.equal(readiness, 0);
    assert.equal(Number.isNaN(readiness), false);
  });

  it('returns 0% readiness and 0 counts across all 5 domains when empty', () => {
    const breakdown = calculateDomainReadiness([]);
    assert.equal(breakdown.length, 5);
    for (const row of breakdown) {
      assert.equal(row.readiness, 0);
      assert.equal(row.completedCount, 0);
      assert.equal(row.totalCount, 0);
      assert.equal(Number.isFinite(row.readiness), true);
    }
  });

  it('returns 0 counts and 0% across all blocker owners when no tickets exist', () => {
    const owners = calculateBlockerAccountability([]);
    assert.equal(owners.length, 4);
    for (const row of owners) {
      assert.equal(row.count, 0);
      assert.equal(row.blockedCount, 0);
      assert.equal(row.pushbackCount, 0);
      assert.equal(row.percentage, 0);
    }
  });

  it('returns Green status cleanly on empty workspace (0 checks, 0 tickets)', () => {
    const rag = calculateRagStatus(0, [], 0);
    assert.equal(rag.status, 'Green');
    assert.match(rag.reason, /Awaiting commissioning items/);
  });
});

describe('Weighted Readiness & Matrix Calculations', () => {
  it('calculates weighted readiness accurately across statuses', () => {
    const items: CommissioningItem[] = [
      makeCheck({ id: 'c1', status: 'Pending' }), // 0
      makeCheck({ id: 'c2', status: 'In Calibration' }), // 0.5
      makeCheck({ id: 'c3', status: 'Field Verified' }), // 0.85
      makeCheck({ id: 'c4', status: 'MD Signed Off' }), // 1.0
    ];
    // (0 + 0.5 + 0.85 + 1.0) / 4 = 0.5875 -> 59%
    assert.equal(calculateReadiness(items), 59);
  });

  it('cycles matrix check status in deterministic order', () => {
    assert.equal(getNextMatrixStatus('Pending'), 'In Calibration');
    assert.equal(getNextMatrixStatus('In Calibration'), 'Field Verified');
    assert.equal(getNextMatrixStatus('Field Verified'), 'MD Signed Off');
    assert.equal(getNextMatrixStatus('MD Signed Off'), 'Pending');
  });

  it('escalates RAG to Red when early readiness is stalled by critical external blockers', () => {
    const blockedTicket = makeTicket({
      status: 'Blocked / Pending External',
      priority: 'Critical',
      blockerOwner: 'Client / Site Access',
      pushbackRisk: true,
    });
    const rag = calculateRagStatus(25, [blockedTicket], 11);
    assert.equal(rag.status, 'Red');
  });
});

describe('Ticket Filtering, Audit Sorting & Utilities', () => {
  it('filters tickets by site, chip, status, and externalReference search query', () => {
    const tickets: Ticket[] = [
      makeTicket({
        id: 'CB-001',
        siteId: 'site-cb',
        status: 'Blocked / Pending External',
        pushbackRisk: true,
        externalReference: 'Dock crane access awaited',
      }),
      makeTicket({
        id: 'CB-002',
        siteId: 'site-cb',
        status: 'Field Verified',
        domain: 'Hydraulics',
        externalReference: 'Valve block calibration',
      }),
      makeTicket({
        id: 'WD-001',
        siteId: 'site-wd',
        status: 'Signed Off',
        pushbackRisk: true,
      }),
    ];

    assert.equal(filterTickets(tickets, { siteId: 'site-cb', chip: 'All' }).length, 2);
    assert.equal(filterTickets(tickets, { siteId: 'all', chip: 'Pushback Risk' }).length, 1);
    assert.equal(filterTickets(tickets, { siteId: 'all', chip: 'Sign-Off Queue' }).length, 1);
    assert.equal(
      filterTickets(tickets, { siteId: 'all', chip: 'All', searchQuery: 'crane' })[0]?.id,
      'CB-001'
    );
  });

  it('sorts audit logs newest-first by ISO-8601 timestamp and filters per ticket', () => {
    const logs: AuditLogEntry[] = [
      {
        id: 'a1',
        ticketId: 'CB-001',
        entityType: 'ticket',
        timestamp: '2026-04-10T09:00:00.000Z',
        actor: 'Kamil Kopec',
        action: 'Logged CB-001',
      },
      {
        id: 'a3',
        ticketId: 'CB-001',
        entityType: 'ticket',
        timestamp: '2026-04-12T15:30:00.000Z',
        actor: 'Alvin Clarke',
        action: 'Signed Off CB-001',
      },
      {
        id: 'a2',
        ticketId: 'CB-002',
        entityType: 'ticket',
        timestamp: '2026-04-11T12:00:00.000Z',
        actor: 'Kamil Kopec',
        action: 'Logged CB-002',
      },
    ];

    const sorted = sortAuditLogsNewestFirst(logs);
    assert.deepEqual(
      sorted.map((l) => l.id),
      ['a3', 'a2', 'a1']
    );

    const ticketLogs = getTicketAuditLogs(logs, 'CB-001');
    assert.deepEqual(
      ticketLogs.map((l) => l.id),
      ['a3', 'a1']
    );
  });

  it('generates sequential ticket IDs and unique site codes', () => {
    const tickets = [makeTicket({ id: 'CB-001' }), makeTicket({ id: 'CB-004' })];
    assert.equal(generateNextTicketId('CB', tickets), 'CB-005');
    assert.equal(generateNextTicketId('WD', tickets), 'WD-001');

    const sites: SiteProject[] = [
      {
        id: 's1',
        code: 'CB',
        name: 'Campbeltown Bond',
        shortName: 'Campbeltown Bond',
        client: 'Client',
        location: 'UK',
        stage: 'Active Commissioning',
        leadEngineer: 'Kamil Kopec',
        externalReference: '',
        targetHandover: 'TBC',
        createdAt: '2026-05-01T00:00:00.000Z',
      },
    ];
    assert.equal(deriveSiteCode('Campbeltown Bond East', sites), 'CB2');
    assert.equal(deriveSiteCode('Witchburn Distillery', sites), 'WD');
  });

  it('formats UK dates and WhatsApp feedback text cleanly', () => {
    assert.equal(formatUkDate('2026-05-04T14:05:00.000Z'), '04 May 2026');
    assert.match(formatUkDateTime('2026-05-04T14:05:00.000Z'), /^04 May 2026, \d{2}:\d{2}$/);
    assert.equal(formatUkDate(''), '—');

    const emptyMsg = formatFeedbackForMessaging([]);
    assert.match(emptyMsg, /No customisation notes logged yet/);
  });
});

describe('Daily Site Log Utilities', () => {
  it('generates sequential LOG-001 IDs and groups logs chronologically by date', () => {
    const entries: DailyLogEntry[] = [
      {
        id: 'LOG-001',
        date: '2026-05-02',
        siteId: 'site-1',
        category: 'Commissioning',
        hoursSpent: 6,
        summary: 'Completed shuttle traction homing sequence',
        loggedBy: 'Kamil Kopec',
        createdAt: '2026-05-02T16:00:00.000Z',
      },
      {
        id: 'LOG-003',
        date: '2026-05-04',
        siteId: 'site-1',
        category: 'Calibration & Testing',
        hoursSpent: 4.5,
        summary: 'Sick laser lane alignment verification',
        nextSteps: 'Run 20-cycle endurance test',
        loggedBy: 'Kamil Kopec',
        createdAt: '2026-05-04T15:30:00.000Z',
      },
      {
        id: 'LOG-002',
        date: '2026-05-04',
        siteId: 'site-1',
        category: 'Logistics & Travel',
        hoursSpent: 3,
        summary: 'Morning transit to Argyll with spare encoder module',
        loggedBy: 'Kamil Kopec',
        createdAt: '2026-05-04T10:00:00.000Z',
      },
    ];

    assert.equal(generateNextDailyLogId([]), 'LOG-001');
    assert.equal(generateNextDailyLogId(entries), 'LOG-004');

    const asc = sortDailyLogsChronologically(entries, 'asc');
    assert.deepEqual(
      asc.map((e) => e.id),
      ['LOG-001', 'LOG-002', 'LOG-003']
    );

    const grouped = groupDailyLogsByDate(entries, 'desc');
    assert.equal(grouped.length, 2);
    assert.equal(grouped[0].date, '2026-05-04');
    assert.equal(grouped[0].totalHours, 7.5);
    assert.equal(grouped[0].entries.length, 2);
    assert.equal(formatIsoDateUk('2026-05-04'), '04 May 2026');
  });

  it('filters tickets precisely by blockerOwnerFilter and activeOnly for Blocker Accountability drill-down', () => {
    const vendorBlockers = filterTickets(INITIAL_WORKSPACE_DATA.tickets, {
      siteId: 'site-campbeltown',
      chip: 'Blocked',
      blockerOwnerFilter: 'Third-Party / Hardware Vendor',
    });
    assert.deepEqual(
      vendorBlockers.map((t) => t.id),
      ['CB-002', 'CB-005']
    );

    const oakwayActiveOnly = filterTickets(INITIAL_WORKSPACE_DATA.tickets, {
      siteId: 'site-campbeltown',
      chip: 'All',
      blockerOwnerFilter: 'Oakway Field Ops',
      activeOnly: true,
    });
    assert.deepEqual(
      oakwayActiveOnly.map((t) => t.id),
      ['CB-004', 'CB-006']
    );
  });
});
