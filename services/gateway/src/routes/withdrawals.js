import { Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth.js';
import { dataService } from '../services/dataService.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  if (!['provider', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Accès réservé aux livreurs et aux administrateurs.' });
  }
  try {
    if (req.user.role === 'provider') {
      const params = { provider_id: req.user.sub };
      const [{ data: requests }, { data: earnings }] = await Promise.all([
        dataService.get('/withdrawals/', { params }),
        dataService.get('/provider-earnings/', { params }),
      ]);
      return res.json({ requests, ...earnings });
    }
    const { data } = await dataService.get('/withdrawals/');
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.post('/', authorize('provider'), async (req, res, next) => {
  try {
    const body = z.object({
      amount: z.coerce.number().int().positive(),
      payout_phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, 'Le numéro doit être au format international, par exemple +2290123456789.'),
    }).parse(req.body);
    const { data } = await dataService.post('/withdrawals/', {
      ...body,
      provider_id: req.user.sub,
    });
    return res.status(201).json(data);
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id', authorize('admin'), async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const body = z.object({
      status: z.enum(['paid', 'rejected']),
      admin_note: z.string().trim().max(500).optional().default(''),
    }).parse(req.body);
    const { data } = await dataService.patch(`/withdrawals/${id}/`, body);
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

export default router;
