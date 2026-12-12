import { Router } from 'express';
import { z } from 'zod';
import { runbookController } from '../controllers/runbook.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
const idSchema = z.string().regex(/^[a-f\d]{24}$/i);
const runbookFields = {
  title: z.string().trim().min(1).max(200),
  serviceId: idSchema,
  severityScope: z.enum(['P1', 'P2', 'P3', 'P4']).optional(),
  summary: z.string().trim().optional(),
  steps: z.string().trim().min(1),
  tags: z.array(z.string().trim().min(1)).optional(),
};
const createSchema = z.object({
  ...runbookFields,
  severityScope: runbookFields.severityScope,
});
const updateSchema = z
  .object(runbookFields)
  .partial()
  .refine((value) => Object.keys(value).length > 0);

router.use(authenticate);
router.get(
  '/',
  validate({
    query: z.object({
      serviceId: idSchema.optional(),
      q: z.string().trim().min(1).optional(),
    }),
  }),
  runbookController.list
);
router.get('/:id', validate({ params: z.object({ id: idSchema }) }), runbookController.get);
router.post('/', authorize('admin'), validate({ body: createSchema }), runbookController.create);
router.patch(
  '/:id',
  authorize('admin'),
  validate({ params: z.object({ id: idSchema }), body: updateSchema }),
  runbookController.update
);
router.delete(
  '/:id',
  authorize('admin'),
  validate({ params: z.object({ id: idSchema }) }),
  runbookController.remove
);

export default router;
