import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { sendEmail } from '../services/email.js';

const router = Router();
const contactLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Trop de messages envoyés. Réessayez dans quelques minutes.' },
});
const contactMessage = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  subject: z.string().trim().min(2).max(150).refine((value) => !/[\r\n]/.test(value), 'Objet invalide'),
  message: z.string().trim().min(10).max(5000),
});

router.post('/', contactLimit, async (req, res, next) => {
  try {
    const body = contactMessage.parse(req.body);
    if (!config.smtpUrl) {
      return res.status(503).json({
        message: `L’envoi d’e-mails est indisponible pour le moment. Écrivez-nous directement à ${config.contactEmail}.`,
      });
    }

    const sent = await sendEmail({
      to: config.contactEmail,
      replyTo: body.email,
      subject: `[Contact Sylas] ${body.subject}`,
      text: `Nom : ${body.name}\nE-mail : ${body.email}\nObjet : ${body.subject}\n\nMessage :\n${body.message}`,
    });
    if (!sent) {
      return res.status(502).json({
        message: `Votre message n’a pas pu être transmis. Réessayez ou écrivez-nous directement à ${config.contactEmail}.`,
      });
    }

    return res.status(202).json({
      message: 'Votre message a été transmis à l’équipe Sylas. Nous vous répondrons à l’adresse indiquée.',
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
