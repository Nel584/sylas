import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import authRoutes from './routes/auth.js';
import serviceRoutes from './routes/services.js';
import appointmentRoutes from './routes/appointments.js';
import adminRoutes from './routes/admin.js';
import enterpriseRoutes from './routes/enterprise.js';
import withdrawalRoutes from './routes/withdrawals.js';
import contactRoutes from './routes/contact.js';
import paymentRoutes from './routes/payments.js';
import providerRoutes from './routes/provider.js';
import { errorHandler } from './middleware/errorHandler.js';

const dirname = path.dirname(fileURLToPath(import.meta.url));
export const app = express();
app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: config.nodeEnv === 'production' ? {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'ws:', 'wss:'],
    },
  } : false,
}));
app.use(cors({ origin: config.nodeEnv === 'production' ? false : config.corsOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan(config.nodeEnv === 'production' ? 'combined' : 'dev'));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 180, standardHeaders: true, legacyHeaders: false }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'gateway' }));
app.use('/api/auth', authRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/enterprise', enterpriseRoutes);
app.use('/api/provider', providerRoutes);
app.use('/api/withdrawals', withdrawalRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/contact', contactRoutes);

const publicDir = path.resolve(dirname, '../public');
app.use(express.static(publicDir));
app.get('*', (req, res, next) => req.path.startsWith('/api') ? next() : res.sendFile(path.join(publicDir, 'index.html'), (error) => error ? next() : undefined));
app.use((_req, res) => res.status(404).json({ message: 'Route not found' }));
app.use(errorHandler);
