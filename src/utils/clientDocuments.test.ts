import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_FIELD_ENGINEER, MANAGING_DIRECTOR, SiteProject, Ticket } from '../types';
import {
  buildClientTicketShareText,
  buildReportShareText,
  formatDocumentRef,
  getClientDependencies,
  getClientSafeStatusLabel,
  getClientSafeTicketSummary,
  getClientSafeTickets,
  getSiteAddressDisplay,
  getSiteClientDisplayName,
  getSiteContactDisplay,
  splitBeforeAfterPhotos,
} from './clientDocuments';

const sampleSite: SiteProject = {
  id: 'site-1',
  code: 'CB',
  name: 'Campbeltown Bond – Shuttle Commissioning',
  shortName: 'Campbeltown Bond',
  client: 'Pointer Group',
  clientCompany: 'Pointer Group Logistics Ltd',
  siteAddress: 'Unit 4, Bond Industrial Park, Argyll PA28',
  clientContact: 'Ian MacLeod',
  location: 'Argyll, Scotland',
  stage: 'Active Commissioning',
  leadEngineer: DEFAULT_FIELD_ENGINEER,
  externalReference: '',
  targetHandover: 'June 2026',
  createdAt: '2026-05-01T08:00:00.000Z',
};

function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 'CB-001',
    siteId: 'site-1',
    title: 'Shuttle encoder calibration on Lane 4',
    domain: 'Sensors & Encoders',
    status: 'Field Verified',
    priority: 'High',
    blockerOwner: 'Oakway Field Ops',
    loggedBy: DEFAULT_FIELD_ENGINEER,
    assignee: DEFAULT_FIELD_ENGINEER,
    reviewSignOffBy: MANAGING_DIRECTOR,
    externalReference: 'Internal vendor escalation #991',
    pushbackRisk: true,
    clientVisible: true,
    clientSummary: 'Recalibrated Lane 4 shuttle optical encoder and verified ±1mm positioning.',
    internalNotes: 'CONFIDENTIAL_INTERNAL_NOTE_DO_NOT_LEAK — client site crew delayed access',
    description: 'Encoder calibration on Lane 4',
    rootCause: 'INTERNAL_ROOT_CAUSE_LEAK_CHECK',
    correctiveAction: 'Adjusted sensor bracket',
    createdAt: '2026-05-01T08:30:00.000Z',
    updatedAt: '2026-05-02T14:00:00.000Z',
    evidencePhotos: [],
    notes: [],
    ...overrides,
  };
}

describe('Client-Ready Document Ref & Metadata Helpers', () => {
  it('formats report and job document references deterministically', () => {
    assert.equal(formatDocumentRef('report', undefined, '2026-05-14T10:00:00.000Z'), 'OAK-RPT-20260514');
    assert.equal(formatDocumentRef('job', 'cb-001'), 'JOB-CB-001');
  });

  it('resolves optional client header metadata with clean fallbacks', () => {
    assert.equal(getSiteClientDisplayName(sampleSite), 'Pointer Group Logistics Ltd');
    assert.equal(getSiteAddressDisplay(sampleSite), 'Unit 4, Bond Industrial Park, Argyll PA28');
    assert.equal(getSiteContactDisplay(sampleSite), 'Ian MacLeod');
    assert.equal(getSiteClientDisplayName(null), 'Oakway Storage Client Portfolio');
  });
});

describe('Strict Client-Facing Sanitisation Boundary', () => {
  it('excludes tickets with clientVisible === false', () => {
    const t1 = makeTicket({ id: 'CB-001', clientVisible: true });
    const t2 = makeTicket({ id: 'CB-002', clientVisible: false, title: 'INTERNAL_ONLY_TICKET' });
    const safe = getClientSafeTickets([t1, t2]);
    assert.equal(safe.length, 1);
    assert.equal(safe[0].id, 'CB-001');
  });

  it('never leaks internalNotes or rootCause in client summary or share text', () => {
    const ticket = makeTicket({
      evidencePhotos: [
        {
          id: 'p1',
          dataUrl: 'data:image/png;base64,AAA',
          tag: 'Before / Issue',
          caption: 'Before calibration',
          timestamp: '2026-05-02T10:00:00.000Z',
        },
        {
          id: 'p2',
          dataUrl: 'data:image/png;base64,BBB',
          tag: 'After / Verified',
          caption: 'After calibration',
          timestamp: '2026-05-02T13:30:00.000Z',
        },
      ],
      clientSignOff: {
        signerName: 'Ian MacLeod',
        signerRole: 'Site Operations Manager',
        signatureDataUrl: 'data:image/png;base64,SIG',
        signedAt: '2026-05-02T14:15:00.000Z',
      },
    });

    const summary = getClientSafeTicketSummary(ticket);
    assert.match(summary, /Recalibrated Lane 4/);
    assert.doesNotMatch(summary, /CONFIDENTIAL_INTERNAL_NOTE_DO_NOT_LEAK/);
    assert.doesNotMatch(summary, /INTERNAL_ROOT_CAUSE_LEAK_CHECK/);

    const shareText = buildClientTicketShareText(ticket, sampleSite);
    assert.match(shareText, /JOB-CB-001/);
    assert.match(shareText, /Ian MacLeod/);
    assert.match(shareText, /2 site photos attached/);
    assert.doesNotMatch(shareText, /CONFIDENTIAL_INTERNAL_NOTE_DO_NOT_LEAK/);
    assert.doesNotMatch(shareText, /INTERNAL_ROOT_CAUSE_LEAK_CHECK/);
    assert.doesNotMatch(shareText, /Pushback/i);
  });

  it('diplomatically reframes client/external blockers and excludes hidden tickets', () => {
    const clientBlocked = makeTicket({
      id: 'CB-003',
      status: 'Blocked / Pending External',
      blockerOwner: 'Client / Site Access',
      clientVisible: true,
      clientSummary: 'Awaiting clear aisle access in Bond 2 to complete load test.',
    });
    const hiddenBlocked = makeTicket({
      id: 'CB-004',
      status: 'Blocked / Pending External',
      blockerOwner: 'Client / Site Access',
      clientVisible: false,
      title: 'HIDDEN_COMMERCIAL_ISSUE',
    });

    assert.equal(getClientSafeStatusLabel('Blocked / Pending External'), 'Awaiting Site / External Action');

    const deps = getClientDependencies([clientBlocked, hiddenBlocked], [sampleSite]);
    assert.equal(deps.length, 1);
    assert.equal(deps[0].ticketId, 'CB-003');
    assert.equal(deps[0].dependencyCategory, 'Awaiting Site Access / Client Action');
  });

  it('splits Before / After photos accurately and separates client vs internal report share text', () => {
    const split = splitBeforeAfterPhotos([
      { id: '1', dataUrl: 'a', tag: 'Before / Issue', timestamp: '2026-05-01T10:00:00.000Z' },
      { id: '2', dataUrl: 'b', tag: 'After / Verified', timestamp: '2026-05-01T11:00:00.000Z' },
    ]);
    assert.equal(split.hasPair, true);
    assert.equal(split.before.length, 1);
    assert.equal(split.after.length, 1);

    const visible = makeTicket({ id: 'CB-001', clientVisible: true });
    const hidden = makeTicket({ id: 'CB-002', clientVisible: false, clientSummary: 'SECRET_HIDDEN_ITEM' });

    const clientShare = buildReportShareText({
      audience: 'client',
      reportTitle: 'Automation Report',
      selectedSite: sampleSite,
      sites: [sampleSite],
      tickets: [visible, hidden],
      readiness: 72,
      dailyLogCount: 3,
    });
    assert.match(clientShare, /Client Project Update/);
    assert.doesNotMatch(clientShare, /SECRET_HIDDEN_ITEM/);
    assert.doesNotMatch(clientShare, /Pushback/i);
    assert.doesNotMatch(clientShare, /CONFIDENTIAL_INTERNAL_NOTE_DO_NOT_LEAK/);

    const internalShare = buildReportShareText({
      audience: 'internal',
      reportTitle: 'Executive Audit',
      selectedSite: sampleSite,
      sites: [sampleSite],
      tickets: [visible, hidden],
      readiness: 72,
      dailyLogCount: 3,
    });
    assert.match(internalShare, /\[INTERNAL ONLY\]/);
    assert.match(internalShare, /Pushback Risks: 2/);
  });
});
