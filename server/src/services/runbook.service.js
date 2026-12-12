import { AppError } from '../middleware/errorHandler.js';
import { incidentRepository } from '../repositories/incident.repository.js';
import { runbookRepository } from '../repositories/runbook.repository.js';
import { serviceRepository } from '../repositories/service.repository.js';

export const runbookService = {
  list(filters) {
    return runbookRepository.findAll(filters);
  },

  async get(id) {
    const runbook = await runbookRepository.findById(id);
    if (!runbook) throw new AppError('Runbook not found', 404, 'NOT_FOUND');
    return runbook;
  },

  async create(data, createdBy) {
    if (data.serviceId && !(await serviceRepository.findById(data.serviceId))) {
      throw new AppError('Service not found', 404, 'SERVICE_NOT_FOUND');
    }
    return runbookRepository.create({ ...data, createdBy });
  },

  async update(id, data) {
    if (data.serviceId && !(await serviceRepository.findById(data.serviceId))) {
      throw new AppError('Service not found', 404, 'SERVICE_NOT_FOUND');
    }
    const runbook = await runbookRepository.updateById(id, data);
    if (!runbook) throw new AppError('Runbook not found', 404, 'NOT_FOUND');
    return runbook;
  },

  async remove(id) {
    const runbook = await runbookRepository.findById(id);
    if (!runbook) throw new AppError('Runbook not found', 404, 'NOT_FOUND');
    await incidentRepository.clearRunbookReference(id);
    await runbookRepository.deleteById(id);
    return runbook;
  },
};
