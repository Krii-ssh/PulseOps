import { analyticsService } from '../services/analytics.service.js';

export const analyticsController = {
  async summary(_req, res, next) {
    try {
      const summary = await analyticsService.summary();
      res.status(200).json({ summary });
    } catch (err) {
      next(err);
    }
  },
};
