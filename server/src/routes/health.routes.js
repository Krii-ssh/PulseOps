import { Router } from 'express';
import { getDbConnectionState } from '../config/db.js';

const router = Router();

router.get('/', (_req, res) => {
  const dbState = getDbConnectionState();
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    database: {
      state: dbState,
    },
  });
});

export default router;
