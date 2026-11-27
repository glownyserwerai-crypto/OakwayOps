export type RoleView = 'md' | 'ops';
export type ThemeMode = 'dark' | 'light';
export type ActiveTab = 'pulse' | 'tickets' | 'matrix' | 'reports' | 'feedback';

/**
 * Oakway OpsHub is operated strictly by two authorised users.
 */
export type SystemActor = 'Kamil Kopec' | 'Alvin Clarke';

export const SYSTEM_ACTORS: SystemActor[] = ['Kamil Kopec', 'Alvin Clarke'];

export const DEFAULT_FIELD_ENGINEER = 'Kamil Kopec' as const;
export const MANAGING_DIRECTOR = 'Alvin Clarke' as const;

export type SiteStage =
  | 'Active Commissioning'
  | 'Site Assessment & Prep'
  | 'Ongoing R&D'
  | 'Handed Over';

export type RagStatus = 'Green' | 'Amber' | 'Red';

export type EngineeringDomain =
  | 'PLC / CODESYS'
  | 'Hydraulics'
  | 'Sensors & Encoders'
  | 'StoreLogiq WCS'
  | 'Mechanical & Site';

export type TicketStatus =
  | 'Open'
  | 'In Progress'
  | 'Blocked / Pending External'
  | 'Field Verified'
  | 'Signed Off';

export type TicketPriority = 'Critical' | 'High' | 'Medium' | 'Low';

export type BlockerOwner =
  | 'Oakway Field Ops'
  | 'Client / Site Access'
  | 'Third-Party / Hardware Vendor'
  | 'PLC / Automation Dev';

export type MatrixCheckStatus =
  | 'Pending'
  | 'In Calibration'
  | 'Field Verified'
  | 'MD Signed Off';

export type ReportMode = 'automation' | 'executive' | 'sat';
export type ReportAudienceMode = 'client' | 'internal';

export type FeedbackPriority = 'Must Have' | 'Should Have' | 'Nice to Have';
export type FeedbackStatus = 'Logged' | 'Planned' | 'Done';

export type AuditEntityType =
  | 'site'
  | 'ticket'
  | 'commissioning'
  | 'dailyLog'
  | 'report'
  | 'feedback';

export type DailyLogCategory =
  | 'Commissioning'
  | 'Calibration & Testing'
  | 'Documentation & R&D'
  | 'Fault Finding'
  | 'Site Coordination'
  | 'Logistics & Travel';

export const DAILY_LOG_CATEGORIES: DailyLogCategory[] = [
  'Commissioning',
  'Calibration & Testing',
  'Documentation & R&D',
  'Fault Finding',
  'Site Coordination',
  'Logistics & Travel',
];

export interface DailyLogEntry {
  id: string; // e.g. LOG-001
  date: string; // ISO date string YYYY-MM-DD
  siteId: string;
  category: DailyLogCategory;
  hoursSpent?: number;
  summary: string;
  nextSteps?: string;
  loggedBy: 'Kamil Kopec';
  createdAt: string; // ISO-8601 timestamp
}

export interface AuditLogEntry {
  id: string;
  siteId?: string;
  ticketId?: string;
  entityType: AuditEntityType;
  timestamp: string; // ISO-8601 string for exact chronological sorting
  actor: SystemActor;
  action: string;
  domain?: EngineeringDomain;
}

export type EvidencePhotoTag = 'Before / Issue' | 'After / Verified';

export const EVIDENCE_PHOTO_TAGS: EvidencePhotoTag[] = [
  'Before / Issue',
  'After / Verified',
];

export interface EvidencePhoto {
  id: string;
  dataUrl: string;
  tag: EvidencePhotoTag;
  caption?: string;
  timestamp: string; // ISO-8601 string
  uploadedBy?: SystemActor;
}

export interface ClientSignOff {
  signerName: string;
  signerRole?: string;
  signatureDataUrl: string;
  signedAt: string; // ISO-8601 string
}

export interface FieldNote {
  id: string;
  author: SystemActor;
  timestamp: string; // ISO-8601 string
  text: string;
}

export interface Ticket {
  id: string; // e.g. CB-001
  siteId: string;
  title: string;
  domain: EngineeringDomain;
  status: TicketStatus;
  priority: TicketPriority;
  blockerOwner: BlockerOwner;
  loggedBy: SystemActor; // Defaults to Kamil Kopec
  assignee: SystemActor; // Strictly Kamil Kopec or Alvin Clarke
  reviewSignOffBy: 'Alvin Clarke';
  signedOffAt?: string; // ISO-8601 string when MD signs off
  externalReference: string; // Optional free-text external / on-site reference
  pushbackRisk: boolean; // Strictly internal — NEVER rendered in Client-Facing exports
  clientVisible: boolean; // Default true — controls inclusion in Client-Facing exports
  clientSummary: string; // External-ready description of issue & work completed
  internalNotes: string; // Strictly internal Oakway notes — NEVER rendered in Client-Facing exports
  description: string;
  rootCause: string;
  correctiveAction: string;
  createdAt: string; // ISO-8601 string
  updatedAt: string; // ISO-8601 string
  evidencePhotos: EvidencePhoto[];
  clientSignOff?: ClientSignOff;
  notes: FieldNote[];
}

export interface CommissioningItem {
  id: string;
  siteId: string;
  domain: EngineeringDomain;
  item: string;
  targetSpec: string;
  status: MatrixCheckStatus;
  verifiedBy: SystemActor | '';
  lastUpdated: string; // ISO-8601 string
}

export interface SiteProject {
  id: string;
  code: string; // 2-3 char ticket prefix
  name: string;
  shortName: string;
  client: string;
  clientCompany?: string; // Client organisation name for corporate headers
  siteAddress?: string; // Full postal / industrial estate address
  clientContact?: string; // Site Manager / Client Representative name
  location: string;
  stage: SiteStage;
  leadEngineer: SystemActor;
  externalReference: string; // Optional free-text on-site / client reference
  targetHandover: string;
  createdAt: string; // ISO-8601 string
}

export interface ReportSectionConfig {
  executiveSummary: boolean;
  systemArchitecture: boolean;
  commissioningMatrix: boolean;
  blockerAccountability: boolean;
  pushbackAuditLog: boolean;
  dailySiteLog: boolean;
  formalSignOff: boolean;
}

export interface MdFeedbackNote {
  id: string;
  module: 'Pulse' | 'Tickets' | 'Matrix' | 'Reports' | 'Navigation / General';
  priority: FeedbackPriority;
  status: FeedbackStatus;
  author: SystemActor;
  note: string;
  createdAt: string; // ISO-8601 string
}

export interface WorkspaceData {
  version: number;
  sites: SiteProject[];
  tickets: Ticket[];
  commissioningItems: CommissioningItem[];
  dailyLogs: DailyLogEntry[];
  auditLogs: AuditLogEntry[];
  reportNotes: Record<string, string>; // Keyed by siteId (or 'all' for portfolio overview)
  mdFeedback: MdFeedbackNote[];
  lastModified: string; // ISO-8601 string
}

export const ENGINEERING_DOMAINS: EngineeringDomain[] = [
  'PLC / CODESYS',
  'Hydraulics',
  'Sensors & Encoders',
  'StoreLogiq WCS',
  'Mechanical & Site',
];

export const TICKET_STATUSES: TicketStatus[] = [
  'Open',
  'In Progress',
  'Blocked / Pending External',
  'Field Verified',
  'Signed Off',
];

export const BLOCKER_OWNERS: BlockerOwner[] = [
  'Client / Site Access',
  'Third-Party / Hardware Vendor',
  'PLC / Automation Dev',
  'Oakway Field Ops',
];

export const MATRIX_STATUS_ORDER: MatrixCheckStatus[] = [
  'Pending',
  'In Calibration',
  'Field Verified',
  'MD Signed Off',
];
