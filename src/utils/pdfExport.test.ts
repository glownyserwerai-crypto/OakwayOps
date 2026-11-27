import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { INITIAL_WORKSPACE_DATA } from '../data/initialData';
import {
  buildReportPdfDocument,
  buildTicketJobCardPdfDocument,
  toPdfSafeText,
} from './pdfExport';

describe('Direct A4 PDF Export Engine & Audience Sanitisation', () => {
  it('normalises smart punctuation and Polish diacritics cleanly for Helvetica PDF output', () => {
    const cleaned = toPdfSafeText('Część • 2–3 min — ≤ ±5 mm „test” …');
    assert.equal(cleaned, 'Czesc - 2-3 min - <= +/-5 mm "test" ...');
  });

  it('generates a valid Client-Facing A4 PDF for Campbeltown Bond with ZERO internal leaks', () => {
    const campbeltown = INITIAL_WORKSPACE_DATA.sites.find((s) => s.id === 'site-campbeltown')!;
    const { doc, filename, plainTextIndex } = buildReportPdfDocument({
      audience: 'client',
      mode: 'automation',
      modeLabel: 'Automation & Commissioning Progress Report',
      modeSubtitle: 'Technical automation progress covering PLC, hydraulics, sensor alignment & WCS integration',
      sections: {
        executiveSummary: true,
        systemArchitecture: true,
        commissioningMatrix: true,
        blockerAccountability: true,
        pushbackAuditLog: true,
        dailySiteLog: true,
        formalSignOff: true,
      },
      selectedSite: campbeltown,
      sites: INITIAL_WORKSPACE_DATA.sites,
      tickets: INITIAL_WORKSPACE_DATA.tickets,
      commissioningItems: INITIAL_WORKSPACE_DATA.commissioningItems,
      dailyLogs: INITIAL_WORKSPACE_DATA.dailyLogs,
      auditLogs: INITIAL_WORKSPACE_DATA.auditLogs,
      architectureNotes: INITIAL_WORKSPACE_DATA.reportNotes['site-campbeltown'],
      now: new Date('2026-11-27T10:00:00.000Z'),
    });

    assert.equal(filename, 'Oakway-automation-campbeltown-bond-client-2026-11-27.pdf');
    assert.ok(doc.getNumberOfPages() >= 1);

    const bytes = new Uint8Array(doc.output('arraybuffer'));
    const header = String.fromCharCode(...bytes.slice(0, 5));
    assert.equal(header, '%PDF-');
    assert.ok(bytes.byteLength > 2000);

    // Must contain verified client-safe technical details
    assert.ok(plainTextIndex.includes('Campbeltown Bond'));
    assert.ok(plainTextIndex.includes('Fergus & James'));
    assert.ok(plainTextIndex.includes('SM-G 24V DC 2.5 kW'));
    assert.ok(plainTextIndex.includes('CB-002'));
    assert.ok(plainTextIndex.includes('CB-003'));
    assert.ok(plainTextIndex.includes('CB-006'));

    // Strictly must NOT contain internal notes, pushback flags, or R&D tickets
    const forbidden = [
      'Robomat',
      'rushed remote edits',
      'unencrypted .exp',
      '5.zip',
      'Pushback Risk',
      'RD-001',
      'RD-002',
      'RD-003',
      'Vendor committed to flying into Glasgow',
    ];
    for (const term of forbidden) {
      assert.equal(
        plainTextIndex.toLowerCase().includes(term.toLowerCase()),
        false,
        `Client-Facing PDF leaked forbidden term: ${term}`
      );
    }
  });

  it('generates an Internal Executive All-Sites A4 PDF containing Pushback Risks, RD-003, and internal notes', () => {
    const { doc, filename, plainTextIndex } = buildReportPdfDocument({
      audience: 'internal',
      mode: 'executive',
      modeLabel: 'Executive Progress & Status Report',
      modeSubtitle: 'Board-level RAG readiness, blocker attribution & contractual pushback audit trail',
      sections: {
        executiveSummary: true,
        systemArchitecture: false,
        commissioningMatrix: false,
        blockerAccountability: true,
        pushbackAuditLog: true,
        dailySiteLog: false,
        formalSignOff: true,
      },
      selectedSite: null,
      sites: INITIAL_WORKSPACE_DATA.sites,
      tickets: INITIAL_WORKSPACE_DATA.tickets,
      commissioningItems: INITIAL_WORKSPACE_DATA.commissioningItems,
      dailyLogs: INITIAL_WORKSPACE_DATA.dailyLogs,
      auditLogs: INITIAL_WORKSPACE_DATA.auditLogs,
      architectureNotes: '',
      now: new Date('2026-11-27T10:00:00.000Z'),
    });

    assert.equal(filename, 'Oakway-executive-all-sites-internal-2026-11-27.pdf');
    assert.ok(doc.getNumberOfPages() >= 1);
    assert.ok(plainTextIndex.includes('CONFIDENTIAL - OAKWAY INTERNAL'));
    assert.ok(plainTextIndex.includes('RD-003'));
    assert.ok(plainTextIndex.includes('[HIDDEN FROM CLIENT]'));
    assert.ok(plainTextIndex.includes('[PUSHBACK RISK]'));
    assert.ok(plainTextIndex.includes('Vendor committed to flying into Glasgow'));
  });

  it('generates a Client-Safe Single-Ticket Service Completion Sheet PDF without leaking internalNotes', () => {
    const campbeltown = INITIAL_WORKSPACE_DATA.sites.find((s) => s.id === 'site-campbeltown')!;
    const cb002 = INITIAL_WORKSPACE_DATA.tickets.find((t) => t.id === 'CB-002')!;

    const { doc, filename, plainTextIndex } = buildTicketJobCardPdfDocument(
      cb002,
      campbeltown,
      new Date('2026-11-27T10:00:00.000Z')
    );

    assert.equal(filename, 'Oakway-Service-Sheet-CB-002-2026-11-27.pdf');
    const bytes = new Uint8Array(doc.output('arraybuffer'));
    assert.equal(String.fromCharCode(...bytes.slice(0, 5)), '%PDF-');
    assert.ok(plainTextIndex.includes('CB-002'));
    assert.ok(plainTextIndex.includes('Campbeltown Bond'));
    assert.equal(plainTextIndex.includes('Robomat'), false);
    assert.equal(plainTextIndex.includes('not been written yet'), false);
  });
});
