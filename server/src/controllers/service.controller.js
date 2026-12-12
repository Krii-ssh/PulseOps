import { serviceService } from '../services/service.service.js';

export const serviceController = {
  async list(req, res, next) {
    try {
      const services = await serviceService.list(req.validated.query);
      res.status(200).json({ services });
    } catch (err) {
      next(err);
    }
  },

  async create(req, res, next) {
    try {
      const service = await serviceService.create(req.validated.body);
      res.status(201).json({ service });
    } catch (err) {
      next(err);
    }
  },

  async update(req, res, next) {
    try {
      const service = await serviceService.update(req.validated.params.id, req.validated.body);
      res.status(200).json({ service });
    } catch (err) {
      next(err);
    }
  },
};
