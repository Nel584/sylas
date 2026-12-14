import { Router } from 'express';
import { createHmac, randomBytes, randomInt, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { dataService } from '../services/dataService.js';
import { sendEmail } from '../services/email.js';
import { sendSms } from '../services/sms.js';
import { config } from '../config.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
const otpRequest = z.object({
  flow: z.literal('register'),
  email: z.string().trim().email().max(254),
  role: z.enum(['customer', 'provider', 'enterprise']),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.preprocess(
    (value) => typeof value === 'string' ? value.trim().replace(/[\s()-]/g, '') : value,
    z.string().regex(/^\+[1-9]\d{7,14}$/),
  ),
});
const otpVerification = z.object({
  requestId: z.string().uuid(),
  code: z.string().regex(/^\d{6}$/),
});
const loginCredentials = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});
const registrationInput = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  name: z.string().trim().min(2).max(120).optional(),
  password: z.string().min(8).max(128),
  role: z.enum(['customer', 'provider', 'enterprise']),
}).superRefine((value, context) => {
  if (value.role === 'enterprise' && !value.name) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['name'],
      message: 'Le nom de l’entreprise est requis.',
    });
  }
});
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Trop de tentatives de connexion. Réessayez dans quelques minutes.' },
});
const otpRequestLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Trop de codes demandés. Réessayez dans quelques minutes.' },
});
const registrationLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Trop de tentatives de création de compte. Réessayez dans quelques minutes.' },
});
const otpVerificationLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Trop de tentatives. Réessayez dans quelques minutes.' },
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
const accountUpdate = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()).optional(),
  phone: z.preprocess(
    (value) => typeof value === 'string' ? value.trim().replace(/[\s()-]/g, '') : value,
    z.union([z.string().regex(/^\+[1-9]\d{7,14}$/), z.literal(''), z.null()]),
  ).optional(),
  city: z.string().trim().max(80).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, { message: 'Aucune information à modifier.' });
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

const maskEmail = (email) => {
  const [name, domain] = email.split('@');
  if (!name || !domain) return email;
  return `${name.slice(0, Math.min(2, name.length))}${'•'.repeat(Math.max(3, name.length - 2))}@${domain}`;
};

const createToken = (user) => jwt.sign(
  { sub: user.id, role: user.role, email: user.email, name: user.name, token_version: user.token_version ?? 0 },
  config.jwtSecret,
  { expiresIn: config.jwtExpiresIn },
);

const maskPhone = (phone) => phone ? `${'•'.repeat(Math.max(0, phone.length - 2))}${phone.slice(-2)}` : null;

router.post('/login', loginLimit, async (req, res, next) => {
  try {
    const body = loginCredentials.parse(req.body);
    const { data: user } = await dataService.get('/users/by-email/', {
      params: { email: body.email.toLowerCase() },
    });
    if (!user.is_active) return res.status(403).json({ message: 'Ce compte est désactivé. Contactez l’assistance.' });
    if (!await bcrypt.compare(body.password, user.password_hash)) {
      return res.status(401).json({ message: 'Adresse e-mail ou mot de passe incorrect.' });
    }
    return res.json({ token: createToken(user), user: safeUser(user) });
  } catch (error) {
    if (error.response?.status === 404) {
      return res.status(401).json({ message: 'Adresse e-mail ou mot de passe incorrect.' });
    }
    return next(error);
  }
});

router.post('/register', registrationLimit, async (req, res, next) => {
  try {
    const body = registrationInput.parse(req.body);
    try {
      await dataService.get('/users/by-email/', { params: { email: body.email } });
      return res.status(409).json({ message: 'Un compte existe déjà avec cette adresse e-mail.' });
    } catch (error) {
      if (error.response?.status !== 404) throw error;
    }
    const password_hash = await bcrypt.hash(body.password, 12);
    const { data: user } = await dataService.post('/users/', {
      name: body.role === 'enterprise' ? body.name : body.email.split('@', 1)[0],
      email: body.email,
      phone: null,
      password_hash,
      role: body.role,
      city: 'Cotonou',
    });
    return res.status(201).json({ token: createToken(user), user: safeUser(user) });
  } catch (error) {
    if (error.response?.status === 400 && /email|phone/i.test(JSON.stringify(error.response.data))) {
      return res.status(409).json({ message: 'Un compte existe déjà avec cette adresse e-mail ou ce numéro de téléphone.' });
    }
    return next(error);
  }
});

router.post('/otp/request', otpRequestLimit, async (req, res, next) => {
  try {
    const body = otpRequest.parse(req.body);
    if (body.role !== 'customer' && !body.name) {
      return res.status(400).json({ message: 'Le nom est requis pour ce type de compte.' });
    }
    const smsConfigured = Boolean(config.twilioAccountSid && config.twilioAuthToken && config.twilioFromNumber);
    if (!smsConfigured && !config.smtpUrl) {
      return res.status(503).json({ message: 'Aucun moyen d’envoi de code n’est configuré sur le serveur.' });
    }
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const challenge = {
      kind: 'register',
      email: body.email.toLowerCase(),
      code_hash: digestResetValue(code),
      expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    };

    challenge.role = body.role;
    challenge.name = body.name ?? body.email.split('@', 1)[0];
    challenge.phone = body.phone.replace(/[\s()-]/g, '');
    challenge.city = 'Cotonou';
    challenge.password_hash = await bcrypt.hash(body.password, 12);

    const { data } = await dataService.post('/auth-otp-challenges/', challenge);
    if (smsConfigured) {
      if (!data.phone) {
        return res.status(503).json({ message: 'Aucun numéro de téléphone disponible pour envoyer le code.' });
      }
      await sendSms({
        to: data.phone,
        message: `Votre code Sylas est ${code}. Il expire dans 5 minutes. Ne le partagez avec personne.`,
      });
      return res.status(202).json({
        requestId: data.id,
        phoneHint: maskPhone(data.phone),
        deliveryMethod: 'sms',
        message: 'Un code de vérification a été envoyé par SMS.',
      });
    }

    const emailSent = await sendEmail({
      to: body.email,
      subject: 'Votre code de vérification Sylas',
      text: `Votre code Sylas est ${code}. Il expire dans 5 minutes. Ne le partagez avec personne.`,
    });
    if (!emailSent) {
      return res.status(503).json({ message: 'Le code n’a pas pu être envoyé par e-mail. Réessayez plus tard.' });
    }
    return res.status(202).json({
      requestId: data.id,
      phoneHint: null,
      deliveryMethod: 'email',
      emailHint: maskEmail(body.email),
      message: 'Un code de vérification a été envoyé par e-mail.',
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/otp/verify', otpVerificationLimit, async (req, res, next) => {
  try {
    const body = otpVerification.parse(req.body);
    const { data } = await dataService.post(`/auth-otp-challenges/${body.requestId}/verify/`, {
      code_hash: digestResetValue(body.code),
    });
    return res.json({ token: createToken(data.user), user: safeUser(data.user) });
  } catch (error) {
    if (error.response?.status === 400 || error.response?.status === 404) {
      return res.status(400).json({ message: 'Code invalide ou expiré. Vérifiez le code SMS ou demandez-en un nouveau.' });
    }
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

router.patch('/me', authenticate, async (req, res, next) => {
  try {
    const body = accountUpdate.parse(req.body);
    const { data } = await dataService.patch(`/users/${req.user.sub}/`, body);
    return res.json({ user: safeUser(data) });
  } catch (error) {
    if (error.response?.status === 400) {
      return res.status(400).json({ message: 'Ces informations ne peuvent pas être enregistrées : vérifiez le nom, l’e-mail, le téléphone ou contactez l’assistance si ce compte existe déjà.' });
    }
    return next(error);
  }
});

export default router;
