import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { dataService } from '../services/dataService.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    if (!['customer', 'enterprise'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Seuls les clients peuvent consulter leurs paiements.' });
    }

    const { data } = await dataService.get('/payments/', {
      params: { customer_id: req.user.sub },
    });
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

export default router;
