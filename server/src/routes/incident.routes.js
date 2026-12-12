import { Router } from 'express';
import { z } from 'zod';
import { incidentController } from '../controllers/incident.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
const idSchema = z.string().regex(/^[a-f\d]{24}$/i);
const severitySchema = z.enum(['P1', 'P2', 'P3', 'P4']);
const statusSchema = z.enum(['OPEN', 'INVESTIGATING', 'MITIGATED', 'RESOLVED']);

router.use(authenticate);
router.post(
  '/simulate',
  validate({ body: z.object({}).strict().default({}) }),
  incidentController.simulate
);
router.get(
  '/',
  validate({
    query: z.object({
      status: statusSchema.optional(),
      severity: severitySchema.optional(),
      serviceId: idSchema.optional(),
      q: z.string().trim().min(1).optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }),
  }),
  incidentController.list
);
router.get('/:id', validate({ params: z.object({ id: idSchema }) }), incidentController.get);
router.post(
  '/',
  validate({
    body: z.object({
      title: z.string().trim().min(1).max(200),
      description: z.string().trim().min(1),
      serviceId: idSchema,
      severity: severitySchema,
      assigneeId: idSchema.nullable().optional(),
      runbookId: idSchema.nullable().optional(),
    }),
  }),
  incidentController.create
);
router.patch(
  '/:id/status',
  validate({
    params: z.object({ id: idSchema }),
    body: z.object({
      status: statusSchema,
      rootCause: z.string().optional(),
      note: z.string().trim().optional(),
    }),
  }),
  incidentController.updateStatus
);
router.post(
  '/:id/timeline',
  validate({
    params: z.object({ id: idSchema }),
    body: z.object({ note: z.string().trim().min(1) }),
  }),
  incidentController.addTimelineEntry
);
router.patch(
  '/:id/assign',
  validate({
    params: z.object({ id: idSchema }),
    body: z.object({ assigneeId: idSchema.nullable() }),
  }),
  incidentController.assign
);

export default router;
