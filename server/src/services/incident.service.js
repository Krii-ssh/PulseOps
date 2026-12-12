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
