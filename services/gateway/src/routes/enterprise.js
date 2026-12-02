import { Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth.js';
import { dataService } from '../services/dataService.js';

const router = Router();
const profileInput = z.object({
  business_name: z.string().trim().min(2).max(140).optional(),
  sector: z.string().trim().max(100).optional(),
  rccm: z.string().trim().max(80).optional(),
  founded_on: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.null()]).optional(),
  description: z.string().trim().max(500).optional(),
  phone: z.string().trim().max(16).optional(),
  email: z.union([z.string().trim().email().max(254), z.literal('')]).optional(),
  address: z.string().trim().max(500).optional(),
  business_days: z.string().trim().max(100).optional(),
  opens_at: z.union([z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), z.null()]).optional(),
  closes_at: z.union([z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), z.null()]).optional(),
  website: z.union([z.string().url().max(200), z.literal('')]).optional(),
  logo_url: z.union([z.string().url().max(200), z.literal('')]).optional(),
  cover_url: z.union([z.string().url().max(200), z.literal('')]).optional(),
}).strict();

router.use(authenticate, authorize('enterprise'));

router.get('/profile', async (req, res, next) => {
  try {
    const { data } = await dataService.get(`/enterprise-profiles/${req.user.sub}/`);
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.patch('/profile', async (req, res, next) => {
  try {
    const body = profileInput.parse(req.body);
    const { data } = await dataService.patch(`/enterprise-profiles/${req.user.sub}/`, body);
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

export default router;
