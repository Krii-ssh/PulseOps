import { AppError } from '../middleware/errorHandler.js';
import { incidentRepository } from '../repositories/incident.repository.js';
import { runbookRepository } from '../repositories/runbook.repository.js';
import { serviceRepository } from '../repositories/service.repository.js';
import { userRepository } from '../repositories/user.repository.js';

const transitions = {
  OPEN: ['INVESTIGATING', 'MITIGATED'],
  INVESTIGATING: ['MITIGATED', 'RESOLVED'],
  MITIGATED: ['RESOLVED', 'INVESTIGATING'],
  RESOLVED: ['INVESTIGATING'],
};

const simulationScenarios = [
  {
    serviceSlug: 'auth-gateway',
    title: 'JWT Signature Verification Spike',
    description:
      'Automated detection reports a sustained increase in JWT signature verification failures across production API requests.',
    severity: 'P1',
  },
  {
    serviceSlug: 'billing-worker',
    title: 'Stripe Webhook Dead-Letter Queue Overflow',
    description:
      'The Stripe webhook dead-letter queue is approaching capacity after repeated delivery retries and elevated processing latency.',
    severity: 'P2',
  },
  {
    serviceSlug: 'telemetry-ingestor',
    title: 'Kafka Consumer Lag > 50k',
    description:
      'Production telemetry consumers are more than 50,000 messages behind the latest Kafka offsets.',
    severity: 'P2',
  },
];

let simulationIndex = 0;

async function syncServiceStatus(serviceId) {
  const signals = await incidentRepository.getServiceHealthSignals(serviceId);
  const status = signals.hasOpenP1
    ? 'down'
    : signals.hasDegradedIncident
      ? 'degraded'
      : 'healthy';
  await serviceRepository.updateStatus(serviceId, status);
}

export const incidentService = {
  list(filters) {
    return incidentRepository.findAll(filters);
  },

  async get(id) {
    const incident = await incidentRepository.findByIdPopulated(id);
    if (!incident) throw new AppError('Incident not found', 404, 'NOT_FOUND');
    return incident;
  },

  async create(data, reporterId) {
    const service = await serviceRepository.findById(data.serviceId);
    if (!service) throw new AppError('Service not found', 404, 'NOT_FOUND');

    if (data.runbookId && !(await runbookRepository.findById(data.runbookId))) {
      throw new AppError('Runbook not found', 404, 'RUNBOOK_NOT_FOUND');
    }
    if (data.assigneeId && !(await userRepository.findById(data.assigneeId))) {
      throw new AppError('Assignee not found', 404, 'USER_NOT_FOUND');
    }

    const incident = await incidentRepository.create({
      ...data,
      reporterId,
      timeline: [
        {
          action: 'CREATED',
          note: 'Incident created',
          actorId: reporterId,
        },
      ],
    });
    await syncServiceStatus(data.serviceId);
    return incident;
  },

  async simulate(reporterId) {
    const services = await serviceRepository.findAll();
    if (services.length === 0) {
      throw new AppError('No services are available for incident simulation', 404, 'SERVICE_NOT_FOUND');
    }

    const scenarioIndex = simulationIndex++;
    const scenario = simulationScenarios[scenarioIndex % simulationScenarios.length];
    const service =
      services.find((candidate) => candidate.slug === scenario.serviceSlug) ??
      services[scenarioIndex % services.length];
    const runbooks = await runbookRepository.findAll({ serviceId: service._id });
    const runbook =
      runbooks.find((candidate) => candidate.severityScope === scenario.severity) ??
      runbooks.find((candidate) => !candidate.severityScope) ??
      runbooks[0];
    const alertNote = `[AUTOMATED ALERT] ${scenario.title}: ${scenario.description}`;
    const incident = await incidentRepository.create({
      title: scenario.title,
      description: scenario.description,
      serviceId: service._id,
      severity: scenario.severity,
      status: 'OPEN',
      reporterId,
      runbookId: runbook?._id ?? null,
      timeline: [
        {
          action: 'AUTOMATED_ALERT',
          note: alertNote,
          actorId: reporterId,
        },
      ],
    });

    await syncServiceStatus(service._id);
    return incident;
  },

  async updateStatus(id, { status, rootCause, note }, actorId) {
    const incident = await incidentRepository.findById(id);
    if (!incident) throw new AppError('Incident not found', 404, 'NOT_FOUND');

    if (!transitions[incident.status]?.includes(status)) {
      throw new AppError(
        `Cannot transition incident from ${incident.status} to ${status}`,
        400,
        'INVALID_STATE_TRANSITION'
      );
    }

    const changes = { status };
    const resolvedAt = new Date();
    if (status === 'RESOLVED') {
      if (!rootCause?.trim()) {
        throw new AppError('Root cause is required to resolve an incident', 400, 'VALIDATION_ERROR');
      }
      changes.rootCause = rootCause.trim();
      changes.resolvedAt = resolvedAt;
      changes.resolutionMinutes = Math.max(
        0,
        Math.floor((resolvedAt.getTime() - new Date(incident.createdAt).getTime()) / 60000)
      );
    } else if (incident.status === 'RESOLVED') {
      changes.resolvedAt = null;
      changes.resolutionMinutes = null;
    }

    const updated = await incidentRepository.updateStatus(id, incident.status, changes, {
      action: `STATUS_${status}`,
      note: note?.trim() || `Status changed from ${incident.status} to ${status}`,
      actorId,
      createdAt: resolvedAt,
    });
    if (!updated) {
      throw new AppError('Incident status changed concurrently; reload and retry', 409, 'CONFLICT');
    }

    await syncServiceStatus(incident.serviceId);
    return updated;
  },

  async addTimelineEntry(id, { note }, actorId) {
    const incident = await incidentRepository.addTimelineEntry(id, {
      action: 'UPDATE',
      note,
      actorId,
    });
    if (!incident) throw new AppError('Incident not found', 404, 'NOT_FOUND');
    return incident;
  },

  async assign(id, assigneeId) {
    if (assigneeId && !(await userRepository.findById(assigneeId))) {
      throw new AppError('Assignee not found', 404, 'USER_NOT_FOUND');
    }
    const incident = await incidentRepository.assign(id, assigneeId);
    if (!incident) throw new AppError('Incident not found', 404, 'NOT_FOUND');
    return incident;
  },
};
