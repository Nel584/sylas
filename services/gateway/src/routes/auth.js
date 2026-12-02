import { Router } from 'express';
import { createHmac, randomBytes, randomInt, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { dataService } from '../services/dataService.js';
import { sendEmail } from '../services/email.js';
import { config } from '../config.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
const credentials = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
});
const loginCredentials = z.object({
  identifier: z.string().trim().min(1).max(254).optional(),
  email: z.string().trim().email().optional(),
  password: z.string().min(8).max(128),
}).refine((body) => Boolean(body.identifier || body.email), { message: 'Enter an email address or phone number' });
const registration = credentials.extend({
  name: z.string().trim().min(2).max(120),
  phone: z.preprocess(
    (value) => typeof value === 'string' ? value.trim().replace(/[\s()-]/g, '') || undefined : value,
    z.string().regex(/^\+[1-9]\d{7,14}$/).optional(),
  ),
  role: z.enum(['customer', 'provider', 'enterprise']).default('customer'),
  city: z.string().trim().min(2).max(80),
});
const resetRequestLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Trop de demandes. Réessayez dans quelques minutes.' },
});
const resetVerificationLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Trop de tentatives. Réessayez dans quelques minutes.' },
});
const resetCompletionLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Trop de tentatives. Réessayez dans quelques minutes.' },
});
const resetRequestBody = z.object({ email: z.string().trim().email().max(254) });
const resetVerificationBody = z.object({
  requestId: z.string().uuid(),
  code: z.string().regex(/^\d{6}$/),
});
const resetCompletionBody = z.object({
  requestId: z.string().uuid(),
  resetToken: z.string().regex(/^[a-f0-9]{64}$/),
  password: z.string().min(8).max(128),
});
const digestResetValue = (value) => createHmac('sha256', config.jwtSecret).update(value).digest('hex');
const invalidResetResponse = (res) => res.status(400).json({ message: 'Code invalide ou expiré. Demandez un nouveau code.' });

const safeUser = (user) => {
  const { password_hash, token_version, ...safe } = user;
  return safe;
};

const createToken = (user) => jwt.sign(
  { sub: user.id, role: user.role, email: user.email, name: user.name, token_version: user.token_version ?? 0 },
  config.jwtSecret,
  { expiresIn: config.jwtExpiresIn },
);

router.post('/login', async (req, res, next) => {
  try {
    const body = loginCredentials.parse(req.body);
    const identifier = (body.identifier ?? body.email).trim();
    const isEmail = identifier.includes('@');
    let lookupPath;
    let lookupValue;
    if (isEmail) {
      lookupPath = '/users/by-email/';
      lookupValue = identifier.toLowerCase();
    } else {
      const phone = identifier.replace(/[\s()-]/g, '');
      if (!/^\+[1-9]\d{7,14}$/.test(phone)) return res.status(401).json({ message: 'Identifiant ou mot de passe invalide' });
      lookupPath = '/users/by-phone/';
      lookupValue = phone;
    }
    const { data: user } = await dataService.get(lookupPath, {
      params: { [isEmail ? 'email' : 'phone']: lookupValue },
    });
    if (!user.is_active) return res.status(403).json({ message: 'This account is disabled' });

    const valid = await bcrypt.compare(body.password, user.password_hash);
    if (!valid) return res.status(401).json({ message: 'Identifiant ou mot de passe invalide' });

    return res.json({ token: createToken(user), user: safeUser(user) });
  } catch (error) {
    if (error.response?.status === 404) return res.status(401).json({ message: 'Identifiant ou mot de passe invalide' });
    return next(error);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    const body = registration.parse(req.body);

    const password_hash = await bcrypt.hash(body.password, 12);
    const { data: user } = await dataService.post('/users/', {
      name: body.name,
      email: body.email.toLowerCase(),
      phone: body.phone ?? null,
      role: body.role,
      city: body.city,
      password_hash,
      is_active: true,
    });

    return res.status(201).json({ token: createToken(user), user: safeUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.post('/password-reset/request', resetRequestLimit, async (req, res, next) => {
  try {
    const { email } = resetRequestBody.parse(req.body);
    if (!config.smtpUrl) {
      return res.status(503).json({
        message: 'La récupération par e-mail est indisponible : le service d’envoi n’est pas configuré. Contactez l’assistance.',
      });
    }

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    const { data } = await dataService.post('/password-resets/', {
      email: email.toLowerCase(),
      code_hash: digestResetValue(code),
      expires_at: expiresAt,
    });
    const requestId = data.id ?? randomUUID();

    if (data.id) {
      void sendEmail({
        to: email,
        subject: 'Votre code de récupération Sylas',
        text: `Votre code de vérification Sylas est : ${code}\n\nCe code expire dans 5 minutes et ne peut être utilisé qu'une seule fois. Si vous n'avez pas demandé cette récupération, ignorez cet e-mail.`,
      }).then((delivered) => {
        if (!delivered) console.error('Password reset email was not delivered');
      }).catch(() => {
        console.error('Password reset email was not delivered');
      });
    }

    return res.status(202).json({
      requestId,
      message: 'Si un compte correspond à cette adresse, un code a été envoyé. Vérifiez aussi vos courriers indésirables. Si rien n’arrive, contactez l’assistance.',
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/password-reset/verify', resetVerificationLimit, async (req, res, next) => {
  try {
    const body = resetVerificationBody.parse(req.body);
    const resetToken = randomBytes(32).toString('hex');
    const resetExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await dataService.post(`/password-resets/${body.requestId}/verify/`, {
      code_hash: digestResetValue(body.code),
      reset_token_hash: digestResetValue(resetToken),
      reset_expires_at: resetExpiresAt,
    });
    return res.json({ resetToken });
  } catch (error) {
    if (error.response?.status === 400 || error.response?.status === 404) return invalidResetResponse(res);
    return next(error);
  }
});

router.post('/password-reset/complete', resetCompletionLimit, async (req, res, next) => {
  try {
    const body = resetCompletionBody.parse(req.body);
    const password_hash = await bcrypt.hash(body.password, 12);
    await dataService.post(`/password-resets/${body.requestId}/complete/`, {
      token_hash: digestResetValue(body.resetToken),
      password_hash,
    });
    return res.json({ message: 'Votre mot de passe a été modifié. Vous pouvez vous reconnecter.' });
  } catch (error) {
    if (error.response?.status === 400 || error.response?.status === 404) {
      return res.status(400).json({ message: 'Cette session de réinitialisation est invalide ou expirée. Recommencez la procédure.' });
    }
    return next(error);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  return res.json({ user: safeUser(req.account) });
});

export default router;
