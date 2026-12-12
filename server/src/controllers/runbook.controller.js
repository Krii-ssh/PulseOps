import { runbookService } from '../services/runbook.service.js';

export const runbookController = {
  async list(req, res, next) {
    try {
      const runbooks = await runbookService.list(req.validated.query);
      res.status(200).json({ runbooks });
    } catch (err) {
      next(err);
    }
  },

  async get(req, res, next) {
    try {
      const runbook = await runbookService.get(req.validated.params.id);
      res.status(200).json({ runbook });
    } catch (err) {
      next(err);
    }
  },

  async create(req, res, next) {
    try {
      const runbook = await runbookService.create(req.validated.body, req.user.sub);
      res.status(201).json({ runbook });
    } catch (err) {
      next(err);
    }
  },

  async update(req, res, next) {
    try {
      const runbook = await runbookService.update(
        req.validated.params.id,
        req.validated.body
      );
      res.status(200).json({ runbook });
    } catch (err) {
      next(err);
    }
  },

  async remove(req, res, next) {
    try {
      await runbookService.remove(req.validated.params.id);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
};
