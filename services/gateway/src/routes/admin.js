import { Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth.js';
import { dataService } from '../services/dataService.js';
import { sendEmail } from '../services/email.js';

const router = Router();
router.use(authenticate, authorize('admin'));

const adminRecordSchema = z.object({
  record_type: z.enum(['incident', 'expense', 'complaint', 'vehicle', 'vehicle_maintenance', 'absence', 'compensation', 'churn', 'corrective_action', 'invoice_payment', 'rating']),
  title: z.string().trim().min(2).max(180),
  data: z.record(z.string(), z.unknown()),
  appointment_id: z.string().uuid().nullable().optional(),
  subject_user_id: z.string().uuid().nullable().optional(),
});

router.get('/records', async (req, res, next) => {
  try {
    const params = {};
    for (const key of ['type', 'appointment_id', 'subject_user_id']) {
      if (typeof req.query[key] === 'string') params[key] = req.query[key];
    }
    const { data } = await dataService.get('/admin/records/', { params });
    return res.json(data);
  } catch (error) { return next(error); }
});

router.post('/records', async (req, res, next) => {
  try {
    const body = adminRecordSchema.parse(req.body);
    const { data } = await dataService.post('/admin/records/', body, { headers: { 'X-Admin-Actor': req.user.sub } });
    return res.status(201).json(data);
  } catch (error) { return next(error); }
});

router.patch('/records/:id', async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const body = adminRecordSchema.partial().parse(req.body);
    const { data } = await dataService.patch(`/admin/records/${id}/`, body, { headers: { 'X-Admin-Actor': req.user.sub } });
    return res.json(data);
  } catch (error) { return next(error); }
});

router.delete('/records/:id', async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    await dataService.delete(`/admin/records/${id}/`);
    return res.status(204).end();
  } catch (error) { return next(error); }
});

router.patch('/appointments/:id/operations', async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const body = z.object({
      amount: z.number().nonnegative().nullable().optional(),
      assigned_vehicle: z.string().trim().max(160).optional(),
      pickup_departure_at: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})?$/).nullable().optional(),
      actual_start_at: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})?$/).nullable().optional(),
      pickup_departure_weather: z.string().trim().max(200).optional(),
      delivery_departure_at: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})?$/).nullable().optional(),
      delivery_departure_weather: z.string().trim().max(200).optional(),
      actual_end_at: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})?$/).nullable().optional(),
    }).partial().parse(req.body);
    const { data } = await dataService.patch(`/admin/appointments/${id}/operations/`, body, { headers: { 'X-Admin-Actor': req.user.sub } });
    return res.json(data);
  } catch (error) { return next(error); }
});

router.get('/analytics', async (req, res, next) => {
  try {
    const params = {};
    for (const key of ['from', 'to']) if (typeof req.query[key] === 'string') params[key] = req.query[key];
    const { data } = await dataService.get('/analytics/', { params });
    res.json(data);
  }
  catch (error) { next(error); }
});

router.get('/users', async (_req, res, next) => {
  try {
    const { data } = await dataService.get('/admin/users/');
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.get('/drivers', async (_req, res, next) => {
  try {
    const { data } = await dataService.get('/admin/drivers/');
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.patch('/drivers/:id/vehicle-verification', async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const body = z.object({
      status: z.enum(['unverified', 'verified', 'incomplete']),
      vehicle_make_model: z.string().trim().max(140).optional(),
      vehicle_registration: z.string().trim().max(80).optional(),
      note: z.string().trim().max(300).optional().default(''),
    }).parse(req.body);
    const { data } = await dataService.patch(`/admin/drivers/${id}/vehicle-verification/`, body);
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.get('/drivers/:id/photo', async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const { data, headers } = await dataService.get(`/admin/drivers/${id}/photo/`, {
      responseType: 'arraybuffer',
      timeout: 15_000,
    });
    res.setHeader('Content-Type', headers['content-type'] ?? 'application/octet-stream');
    res.setHeader('Content-Disposition', headers['content-disposition'] ?? 'inline');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(Buffer.from(data));
  } catch (error) {
    return next(error);
  }
});

router.get('/tracking', async (_req, res, next) => {
  try {
    const { data } = await dataService.get('/admin/tracking/');
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.patch('/users/:id/status', async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const body = z.object({ is_active: z.boolean() }).parse(req.body);
    const { data } = await dataService.patch(`/admin/users/${id}/status/`, body);
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.delete('/users/delete-all', async (_req, res, next) => {
  try {
    const { data } = await dataService.delete('/admin/users/delete-all/');
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.delete('/users/:id', async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    await dataService.delete(`/admin/users/${id}/`);
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

router.post('/appointments', async (req, res, next) => {
  try {
    const body = z.object({
      customer_email: z.string().trim().email().max(254),
      service_id: z.string().uuid(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      address: z.string().trim().min(8).max(500),
      requested_transport_mode: z.enum(['motorcycle', 'car', 'bicycle']),
      notes: z.string().trim().max(1000).optional().default(''),
    }).parse(req.body);

    let customer;
    try {
      const response = await dataService.get('/users/by-email/', {
        params: { email: body.customer_email.toLowerCase() },
      });
      customer = response.data;
    } catch (error) {
      if (error.response?.status === 404) {
        return res.status(404).json({ message: 'Aucun compte client trouvé avec cette adresse e-mail.' });
      }
      return next(error);
    }

    if (!['customer', 'enterprise'].includes(customer.role) || !customer.is_active) {
      return res.status(422).json({ message: 'Cette adresse ne correspond pas à un compte client actif.' });
    }

    const { data: service } = await dataService.get(`/services/${body.service_id}/`);
    if (!service.is_active) return res.status(409).json({ message: 'Ce service n’est plus disponible.' });

    const { data } = await dataService.post('/appointments/', {
      service_id: service.id,
      customer_id: customer.id,
      provider_id: service.provider,
      date: body.date,
      time: body.time,
      address: body.address,
      requested_transport_mode: body.requested_transport_mode,
      notes: body.notes,
    }, { headers: { 'X-Admin-Actor': req.user.sub } });

    const io = req.app.get('io');
    const notification = { type: 'booking_created', appointment: data };
    io.to(`user:${customer.id}`).emit('notification', notification);
    io.to(`user:${service.provider}`).emit('notification', notification);
    await Promise.all([
      sendEmail({
        to: data.customer_email,
        subject: 'Nouvelle demande de livraison Sylas',
        text: `Un administrateur a créé une demande de livraison pour ${data.service_title}.`,
      }),
      sendEmail({
        to: data.provider_email,
        subject: 'Nouvelle demande de livraison Sylas',
        text: `Une demande de livraison pour ${data.service_title} vous attend dans votre espace livreur.`,
      }),
    ]);

    return res.status(201).json(data);
  } catch (error) {
    if (error.response?.status === 400 && error.response?.data?.non_field_errors) {
      return res.status(409).json({ message: error.response.data.non_field_errors[0] });
    }
    return next(error);
  }
});

export default router;
