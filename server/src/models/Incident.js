/**
 * Incident Model (Phase 1 Stub)
 *
 * TODO (Phase 1): Implement Incident Mongoose schema and indexes:
 * - title, description, severity ('sev-1' | 'sev-2' | 'sev-3' | 'sev-4')
 * - status ('open' | 'investigating' | 'mitigated' | 'resolved')
 * - serviceId (ref: 'Service'), assigneeId (ref: 'User'), reporterId (ref: 'User')
 * - runbookId (ref: 'Runbook', optional)
 * - acknowledgedAt, mitigatedAt, resolvedAt timestamps for MTTR calculations
 * - timeline embedded subdocuments (authorId, action, note, createdAt)
 * - Indexes on { status: 1, severity: 1, createdAt: -1 } and { serviceId: 1, resolvedAt: 1 }
 */
export const Incident = null;
