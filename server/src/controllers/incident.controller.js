import { incidentService } from '../services/incident.service.js';

export const incidentController = {
  async list(req, res, next) {
    try {
      const { incidents, total } = await incidentService.list(req.validated.query);
      const { page, limit } = req.validated.query;
      res.status(200).json({
        incidents,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async get(req, res, next) {
    try {
      const incident = await incidentService.get(req.validated.params.id);
      res.status(200).json({ incident });
    } catch (err) {
      next(err);
    }
  },

  async create(req, res, next) {
    try {
      const incident = await incidentService.create(req.validated.body, req.user.sub);
      res.status(201).json({ incident });
    } catch (err) {
      next(err);
    }
  },

  async simulate(req, res, next) {
    try {
      const incident = await incidentService.simulate(req.user.sub);
      res.status(201).json({ incident });
    } catch (err) {
      next(err);
    }
  },

  async updateStatus(req, res, next) {
    try {
      const incident = await incidentService.updateStatus(
        req.validated.params.id,
        req.validated.body,
        req.user.sub
      );
      res.status(200).json({ incident });
    } catch (err) {
      next(err);
    }
  },

  async addTimelineEntry(req, res, next) {
    try {
      const incident = await incidentService.addTimelineEntry(
        req.validated.params.id,
        req.validated.body,
        req.user.sub
      );
      res.status(201).json({ incident });
    } catch (err) {
      next(err);
    }
  },

  async assign(req, res, next) {
    try {
      const incident = await incidentService.assign(
        req.validated.params.id,
        req.validated.body.assigneeId
      );
      res.status(200).json({ incident });
    } catch (err) {
      next(err);
    }
  },
};
