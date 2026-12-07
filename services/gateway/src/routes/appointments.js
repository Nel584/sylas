import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { dataService } from '../services/dataService.js';
import { canRoleTransition, canTransition } from '../utils/transitions.js';
import { sendEmail } from '../services/email.js';

const router = Router();
const unwrap = (data) => data?.results ?? data;

const nowInBenin = () => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Porto-Novo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
};
router.use(authenticate);

const ownsAppointment = (user, appointment) => {
  if (user.role === 'admin') return true;
  if (user.role === 'customer' || user.role === 'enterprise') return appointment.customer_id === user.sub;
  if (user.role === 'provider') return appointment.provider_id === user.sub;
  return false;
};

const omitPayment = (appointment) => {
  const safeAppointment = { ...appointment };
  delete safeAppointment.payment;
  return safeAppointment;
};

const forAppointmentViewer = (user, appointment) => (
  user.role === 'customer' || user.role === 'enterprise'
    ? appointment
    : omitPayment(appointment)
);

router.get('/', async (req, res, next) => {
  try {
    const params = req.user.role === 'admin'
      ? req.query
      : { ...req.query, [req.user.role === 'provider' ? 'provider' : 'customer']: req.user.sub };
    const { data } = await dataService.get('/appointments/', { params });
    const appointments = unwrap(data);
    return res.json(Array.isArray(appointments)
      ? appointments.map((appointment) => forAppointmentViewer(req.user, appointment))
      : appointments);
  } catch (error) {
    return next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { data } = await dataService.get(`/appointments/${req.params.id}/`);
    if (!ownsAppointment(req.user, data))     return res.status(403).json({ message: 'Vous ne pouvez pas accéder à cette livraison.' });
    return res.json(forAppointmentViewer(req.user, data));
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    if (req.user.role !== 'customer' && req.user.role !== 'enterprise') return res.status(403).json({ message: 'Seuls les particuliers et les entreprises peuvent créer une demande de livraison.' });

    const body = z.object({
      service_id: z.string().uuid(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      address: z.string().trim().min(8).max(500),
      notes: z.string().trim().max(1000).optional().default(''),
      payment_operator: z.enum(['mtn', 'moov', 'celtiis']),
      payment_phone: z.preprocess(
        (value) => typeof value === 'string' ? value.trim().replace(/[\s()-]/g, '') : value,
        z.string().regex(/^\+[1-9]\d{7,14}$/),
      ),
    }).parse(req.body);

    const { data: service } = await dataService.get(`/services/${body.service_id}/`);
    if (!service.is_active) return res.status(409).json({ message: 'Ce service n’est pas disponible pour le moment.' });

    const { data } = await dataService.post('/appointments/', {
      ...body,
      customer_id: req.user.sub,
      provider_id: service.provider,
    });

    req.app.get('io').to(`user:${service.provider}`).emit('notification', {
      type: 'booking_created',
      appointment: omitPayment(data),
    });
    await sendEmail({
      to: data.provider_email,
      subject: 'Nouvelle demande de livraison Sylas',
      text: `Une nouvelle demande pour le service ${data.service_title} vous attend dans votre espace livreur.`,
    });
    return res.status(201).json(forAppointmentViewer(req.user, data));
  } catch (error) {
    if (error.response?.status === 400 && error.response?.data?.non_field_errors) {
      return res.status(409).json({ message: error.response.data.non_field_errors[0] });
    }
    return next(error);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    const status = z.enum(['confirmed', 'in_progress', 'completion_requested', 'completed', 'cancelled']).parse(req.body.status);
    const { data: current } = await dataService.get(`/appointments/${req.params.id}/`);

    if (!ownsAppointment(req.user, current)) return res.status(403).json({ message: 'Vous ne pouvez pas modifier cette livraison.' });
    if (!canTransition(current.status, status)) {
      return res.status(409).json({ message: `Cette livraison ne peut pas passer de « ${current.status} » à « ${status} ».` });
    }
    if (!canRoleTransition(req.user.role, current.status, status)) {
      return res.status(403).json({ message: 'Votre rôle ne permet pas cette modification de statut.' });
    }
    if (status === 'in_progress' && `${current.date}T${String(current.time).slice(0, 5)}` > nowInBenin()) {
      return res.status(409).json({ message: 'Vous ne pouvez pas démarrer la livraison avant l’heure prévue.' });
    }

    const { data } = await dataService.patch(`/appointments/${req.params.id}/`, { status });
    const io = req.app.get('io');
    io.to(`user:${current.customer_id}`).emit('notification', { type: 'booking_status', appointment: data });
    io.to(`user:${current.provider_id}`).emit('notification', { type: 'booking_status', appointment: omitPayment(data) });

    const statusLabels = {
      confirmed: 'confirmée',
      in_progress: 'en cours',
      completion_requested: 'en attente de confirmation',
      completed: 'terminée',
      cancelled: 'annulée',
    };
    const statusLabel = statusLabels[status];
    if (req.user.role === 'customer' || req.user.role === 'enterprise') {
      await sendEmail({
        to: current.provider_email,
        subject: 'Mise à jour d’une livraison Sylas',
        text: `${current.customer_name} a modifié la livraison ${current.service_title} : ${statusLabel}.`,
      });
    } else if (req.user.role === 'provider') {
      await sendEmail({
        to: current.customer_email,
        subject: `Livraison Sylas ${statusLabel}`,
        text: `Le statut de votre livraison ${current.service_title} est maintenant : ${statusLabel}.`,
      });
    } else {
      await Promise.all([
        sendEmail({
          to: current.customer_email,
          subject: `Livraison Sylas ${statusLabel}`,
          text: `L’administration Sylas a modifié le statut de votre livraison ${current.service_title} : ${statusLabel}.`,
        }),
        sendEmail({
          to: current.provider_email,
          subject: `Livraison Sylas ${statusLabel}`,
          text: `L’administration Sylas a modifié le statut de la livraison ${current.service_title} de ${current.customer_name} : ${statusLabel}.`,
        }),
      ]);
    }
    return res.json(forAppointmentViewer(req.user, data));
  } catch (error) {
    return next(error);
  }
});

export default router;
