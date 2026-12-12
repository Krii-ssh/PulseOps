import { Router } from 'express';
import { z } from 'zod';
import { serviceController } from '../controllers/service.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
const idSchema = z.string().regex(/^[a-f\d]{24}$/i);
const serviceFields = {
  name: z.string().trim().min(1).max(100),
  slug: z.string().trim().min(1).toLowerCase(),
  ownerTeam: z.string().trim().min(1),
  tier: z.enum(['tier-0', 'tier-1', 'tier-2', 'tier-3']),
  repoUrl: z.string().trim(),
  onCallEmail: z.string().trim().email().or(z.literal('')),
  status: z.enum(['healthy', 'degraded', 'down']),
};
const createSchema = z.object({
  name: serviceFields.name,
  slug: serviceFields.slug,
  ownerTeam: serviceFields.ownerTeam,
  tier: serviceFields.tier.optional(),
  repoUrl: serviceFields.repoUrl.optional(),
  onCallEmail: serviceFields.onCallEmail.optional(),
  status: serviceFields.status.optional(),
});
const updateSchema = z
  .object(serviceFields)
  .partial()
  .refine((value) => Object.keys(value).length > 0);

router.use(authenticate);
router.get(
  '/',
  validate({
    query: z.object({
      status: serviceFields.status.optional(),
      tier: serviceFields.tier.optional(),
    }),
  }),
  serviceController.list
);
router.post('/', authorize('admin'), validate({ body: createSchema }), serviceController.create);
router.patch(
  '/:id',
  authorize('admin'),
  validate({ params: z.object({ id: idSchema }), body: updateSchema }),
  serviceController.update
);

export default router;
