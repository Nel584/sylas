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
const requiredText = (label, maxLength, minLength = 2) => z.string({
  required_error: `${label} est obligatoire.`,
  invalid_type_error: `${label} doit être du texte.`,
}).trim()
  .min(minLength, `${label} doit contenir au moins ${minLength} caractères.`)
  .max(maxLength, `${label} ne peut pas dépasser ${maxLength} caractères.`);
const requiredPhone = (label) => z.preprocess(
  (value) => typeof value === 'string' ? value.trim().replace(/[\s()-]/g, '') : value,
  z.string({
    required_error: `${label} est obligatoire.`,
    invalid_type_error: `${label} est invalide.`,
  }).regex(/^\+?[0-9]{8,15}$/, `Saisissez un numéro de téléphone valide pour ${label.toLocaleLowerCase()}.`),
);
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
  user.role === 'admin'
    ? appointment
    : (() => {
      const safeAppointment = { ...appointment };
      for (const field of [
        'pickup_departed_at', 'pickup_arrived_at', 'parcel_collected_at',
        'delivery_departed_at', 'destination_arrived_at', 'parcel_handed_over_at',
        'scheduled_deadline_at', 'incidents',
      ]) delete safeAppointment[field];
      if (user.role !== 'provider') delete safeAppointment.next_delivery_event;
      return user.role === 'provider' ? omitPayment(safeAppointment) : safeAppointment;
    })()
);

async function recordDeliveryEvent(req, res, id, event, transportMode) {
  if (req.user.role !== 'provider') return res.status(403).json({ message: 'Cette action est réservée au livreur affecté.' });
  const { data: current } = await dataService.get(`/appointments/${id}/`);
  if (!ownsAppointment(req.user, current)) return res.status(403).json({ message: 'Cette livraison ne vous est pas affectée.' });
  const { data: result } = await dataService.post(`/provider/appointments/${id}/events/`, {
    event,
    ...(transportMode ? { transport_mode: transportMode } : {}),
  }, { headers: { 'X-Provider-Actor': req.user.sub } });
  const { data: updated } = await dataService.get(`/appointments/${id}/`);
  if (updated.status !== current.status) {
    const io = req.app.get('io');
    io.to(`user:${current.customer_id}`).emit('notification', { type: 'booking_status', appointment: updated });
    io.to(`user:${current.provider_id}`).emit('notification', { type: 'booking_status', appointment: omitPayment(updated) });
    const label = updated.status === 'in_progress' ? 'en cours' : 'en attente de confirmation';
    await sendEmail({
      to: current.customer_email,
      subject: `Livraison Sylas ${label}`,
      text: `Le livreur a mis à jour la livraison ${current.service_title} : ${label}.`,
    });
  }
  return res.json({ ...forAppointmentViewer(req.user, updated), next_delivery_event: result.next_event });
}

router.get('/', async (req, res, next) => {
  try {
    const params = req.user.role === 'admin'
      ? { ...req.query, include_admin_delivery_details: 'true' }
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
    const { data } = await dataService.get(`/appointments/${req.params.id}/`, {
      params: req.user.role === 'admin' ? { include_admin_delivery_details: 'true' } : undefined,
    });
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
      service_id: z.string({ required_error: 'Choisissez un service de livraison.' }).uuid('Le service choisi est invalide.'),
      date: z.string({ required_error: 'La date souhaitée est obligatoire.' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Saisissez une date valide.'),
      time: z.string({ required_error: 'L’heure souhaitée est obligatoire.' }).regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Saisissez une heure valide.'),
      pickup_contact_name: requiredText('Le nom de la personne qui remet le colis', 120),
      pickup_contact_phone: requiredPhone('le téléphone de départ'),
      pickup_city: requiredText('La ville de départ', 100),
      pickup_district: requiredText('Le quartier de départ', 120),
      pickup_address: requiredText('L’adresse ou le repère de départ', 500, 3),
      recipient_name: requiredText('Le nom de la personne qui reçoit le colis', 120),
      recipient_phone: requiredPhone('le téléphone d’arrivée'),
      destination_city: requiredText('La ville d’arrivée', 100),
      destination_district: requiredText('Le quartier d’arrivée', 120),
      destination_address: requiredText('L’adresse ou le repère d’arrivée', 500, 3),
      package_type: z.enum(['document', 'small', 'medium', 'large'], { required_error: 'Choisissez le type ou la taille du colis.' }),
      requested_transport_mode: z.enum(['motorcycle', 'car', 'bicycle'], { required_error: 'Choisissez le type de véhicule souhaité.' }),
      notes: z.string().trim().max(1000).optional().default(''),
    }).superRefine((data, context) => {
      const pickup = [data.pickup_city, data.pickup_district, data.pickup_address]
        .map((part) => part.trim().toLocaleLowerCase())
        .join('|');
      const destination = [data.destination_city, data.destination_district, data.destination_address]
        .map((part) => part.trim().toLocaleLowerCase())
        .join('|');
      if (pickup === destination) {
        context.addIssue({
          code: 'custom',
          path: ['destination_address'],
          message: 'L’adresse d’arrivée doit être différente de l’adresse de départ.',
        });
      }
    }).parse(req.body);

    const { data: service } = await dataService.get(`/services/${body.service_id}/`);
    if (!service.is_active) return res.status(409).json({ message: 'Ce service n’est pas disponible pour le moment.' });

    const { data } = await dataService.post('/appointments/', {
      ...body,
      customer_id: req.user.sub,
      provider_id: service.provider,
      address: `${body.destination_address}, ${body.destination_district}, ${body.destination_city}`,
    }, { headers: { 'X-Status-Actor': req.user.sub } });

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

router.post('/:id/events', async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const body = z.object({
      event: z.enum(['pickup_departure', 'pickup_arrival', 'parcel_collected', 'delivery_departure', 'destination_arrival', 'parcel_handed_over']),
      transport_mode: z.enum(['motorcycle', 'car', 'bicycle']).optional(),
    }).strict().parse(req.body);
    return await recordDeliveryEvent(req, res, id, body.event, body.transport_mode);
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/incidents', async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    if (req.user.role !== 'provider') return res.status(403).json({ message: 'Cette action est réservée au livreur affecté.' });
    const { data: current } = await dataService.get(`/appointments/${id}/`);
    if (!ownsAppointment(req.user, current)) return res.status(403).json({ message: 'Cette livraison ne vous est pas affectée.' });
    const body = z.object({
      kind: z.enum(['accident', 'panne', 'colis_endommage', 'client_absent', 'autre']),
      description: z.string().trim().min(2).max(2000),
    }).strict().parse(req.body);
    await dataService.post(`/provider/appointments/${id}/incidents/`, body, {
      headers: { 'X-Provider-Actor': req.user.sub },
    });
    return res.status(201).json({ recorded: true });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    const body = z.object({
      status: z.enum(['confirmed', 'in_progress', 'completion_requested', 'completed', 'failed', 'cancelled']),
      transport_mode: z.enum(['motorcycle', 'car', 'bicycle']).optional(),
    }).parse(req.body);
    const status = body.status;
    if (req.user.role === 'provider' && status === 'in_progress') {
      return await recordDeliveryEvent(req, res, z.string().uuid().parse(req.params.id), 'pickup_departure', body.transport_mode);
    }
    if (req.user.role === 'provider' && status === 'completion_requested') {
      return await recordDeliveryEvent(req, res, z.string().uuid().parse(req.params.id), 'parcel_handed_over');
    }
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

    const statusUpdate = { status };
    if (status === 'in_progress') {
      if (req.user.role !== 'provider' || !body.transport_mode) {
        return res.status(400).json({ message: 'Sélectionnez le moyen de déplacement utilisé avant de démarrer la livraison.' });
      }
      const { data: profile } = await dataService.get(`/provider-profiles/${req.user.sub}/`);
      const transportModes = Array.isArray(profile.transport_modes) ? profile.transport_modes : [];
      if (!transportModes.includes(body.transport_mode)) {
        return res.status(400).json({ message: 'Ce moyen de déplacement ne figure pas dans votre profil livreur.' });
      }
      statusUpdate.actual_start_at = new Date().toISOString();
      statusUpdate.used_transport_mode = body.transport_mode;
      statusUpdate.used_vehicle_make_model = String(profile.vehicle_make_model ?? '').trim();
      statusUpdate.used_vehicle_registration = String(profile.vehicle_registration ?? '').trim();
      statusUpdate.used_vehicle_verification_status = String(profile.vehicle_verification_status ?? 'unverified');
      statusUpdate.used_vehicle_verified_at = profile.vehicle_verified_at ?? null;
      statusUpdate.used_vehicle_verification_note = String(profile.vehicle_verification_note ?? '').trim();
      const documents = profile.documents && typeof profile.documents === 'object' ? profile.documents : {};
      statusUpdate.used_vehicle_document_recorded = Boolean(documents.motorcycle_document?.uploaded || documents.car_document?.uploaded);
      statusUpdate.used_driver_license_recorded = Boolean(documents.driver_license_document?.uploaded);
    }
    if (status === 'completed' || status === 'completion_requested') statusUpdate.actual_end_at = current.actual_end_at ?? new Date().toISOString();
    const { data } = await dataService.patch(`/appointments/${req.params.id}/`, statusUpdate, {
      headers: { 'X-Status-Actor': req.user.sub },
    });
    const io = req.app.get('io');
    io.to(`user:${current.customer_id}`).emit('notification', { type: 'booking_status', appointment: data });
    io.to(`user:${current.provider_id}`).emit('notification', { type: 'booking_status', appointment: omitPayment(data) });

    const statusLabels = {
      confirmed: 'confirmée',
      in_progress: 'en cours',
      completion_requested: 'en attente de confirmation',
      completed: 'terminée',
      failed: 'échouée',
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

router.post('/:id/rating', async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    if (!['customer', 'enterprise'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Seuls les clients et entreprises peuvent évaluer un livreur.' });
    }
    const body = z.object({
      rating: z.coerce.number().int().min(1, 'La note doit être comprise entre 1 et 5.').max(5, 'La note doit être comprise entre 1 et 5.'),
      comment: z.string().trim().max(1000).optional().default(''),
    }).parse(req.body);

    const { data } = await dataService.post(`/appointments/${id}/rating/`, {
      customer_id: req.user.sub,
      rating: body.rating,
      comment: body.comment,
    });
    return res.status(201).json(data);
  } catch (error) {
    return next(error);
  }
});

export default router;
