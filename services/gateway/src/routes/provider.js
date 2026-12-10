import { raw, Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth.js';
import { dataService } from '../services/dataService.js';

const router = Router();
const maxDocumentBytes = 5 * 1024 * 1024;
const documentKinds = new Set([
  'identity_document',
  'identity_photo',
  'driver_license_document',
  'motorcycle_document',
  'car_document',
]);
const allowedExtensions = {
  'application/pdf': ['pdf'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
};
const profileInput = z.object({
  full_name: z.string().trim().min(2).max(120),
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
  transport_modes: z.array(z.enum(['motorcycle', 'car', 'bicycle'])).min(1).max(3),
  vehicle_make_model: z.string().trim().max(140).optional(),
  vehicle_registration: z.string().trim().max(80).optional(),
}).strict().superRefine((value, context) => {
  if (new Set(value.transport_modes).size !== value.transport_modes.length) {
    context.addIssue({ code: 'custom', path: ['transport_modes'], message: 'Chaque véhicule ne peut être sélectionné qu’une fois.' });
  }
});

const locationInput = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  accuracy_m: z.number().int().nonnegative().max(100000).nullable().optional(),
}).strict();

const safeDocumentName = (value) => value
  .replace(/\\/g, '/')
  .split('/')
  .at(-1)
  .replace(/[\x00-\x1f\x7f]/g, '')
  .trim()
  .slice(0, 180);

const matchesSignature = (buffer, contentType) => {
  if (contentType === 'application/pdf') return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  if (contentType === 'image/jpeg') return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (contentType === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (contentType === 'image/webp') return buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  return false;
};

router.use(authenticate, authorize('provider'));

router.get('/profile', async (req, res, next) => {
  try {
    const { data } = await dataService.get(`/provider-profiles/${req.user.sub}/`);
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.patch('/profile', async (req, res, next) => {
  try {
    const body = profileInput.parse(req.body);
    const { data } = await dataService.patch(`/provider-profiles/${req.user.sub}/`, body);
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.post('/location', async (req, res, next) => {
  try {
    const body = locationInput.parse(req.body);
    const { data } = await dataService.post(`/provider-profiles/${req.user.sub}/location/`, body);
    req.app.get('io')?.to('role:admin').emit('tracking:location', data);
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.post('/profile/documents/:kind', raw({ type: 'application/octet-stream', limit: maxDocumentBytes }), async (req, res, next) => {
  try {
    const { kind } = req.params;
    if (!documentKinds.has(kind)) return res.status(404).json({ message: 'Type de document inconnu.' });
    const content = req.body;
    if (!Buffer.isBuffer(content) || content.length === 0) return res.status(400).json({ message: 'Choisissez un fichier à envoyer.' });
    const contentType = String(req.get('X-Document-Content-Type') ?? '').toLowerCase();
    const encodedName = String(req.get('X-Document-Name') ?? 'document');
    let fileName;
    try { fileName = safeDocumentName(decodeURIComponent(encodedName)); }
    catch { fileName = safeDocumentName(encodedName); }
    const extension = fileName.split('.').at(-1)?.toLowerCase() ?? '';
    if (!allowedExtensions[contentType]?.includes(extension)) {
      return res.status(400).json({ message: 'Formats acceptés : PDF, JPEG, PNG ou WebP. La photo doit être une image.' });
    }
    if (kind === 'identity_photo' && !contentType.startsWith('image/')) {
      return res.status(400).json({ message: 'La photo d’identité doit être une image.' });
    }
    if (!matchesSignature(content, contentType)) return res.status(400).json({ message: 'Le contenu du fichier ne correspond pas à son format.' });

    const { data } = await dataService.post(
      `/provider-profiles/${req.user.sub}/documents/${kind}/`,
      content,
      {
        timeout: 30_000,
        headers: {
          'Content-Type': 'application/octet-stream',
          'X-Document-Content-Type': contentType,
          'X-Document-Name': encodeURIComponent(fileName),
        },
      },
    );
    return res.status(201).json(data);
  } catch (error) {
    return next(error);
  }
});

router.get('/profile/documents/:kind', async (req, res, next) => {
  try {
    const { kind } = req.params;
    if (!documentKinds.has(kind)) return res.status(404).json({ message: 'Type de document inconnu.' });
    const { data, headers } = await dataService.get(
      `/provider-profiles/${req.user.sub}/documents/${kind}/`,
      { responseType: 'arraybuffer', timeout: 30_000 },
    );
    res.setHeader('Content-Type', headers['content-type'] ?? 'application/octet-stream');
    res.setHeader('Content-Disposition', headers['content-disposition'] ?? 'inline');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(Buffer.from(data));
  } catch (error) {
    return next(error);
  }
});

export default router;
