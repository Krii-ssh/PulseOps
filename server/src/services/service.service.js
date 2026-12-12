import { AppError } from '../middleware/errorHandler.js';
import { serviceRepository } from '../repositories/service.repository.js';

export const serviceService = {
  list(filters) {
    return serviceRepository.findAll(filters);
  },

  async create(data) {
    return serviceRepository.create(data);
  },

  async update(id, data) {
    const service = await serviceRepository.updateById(id, data);
    if (!service) throw new AppError('Service not found', 404, 'NOT_FOUND');
    return service;
  },
};
