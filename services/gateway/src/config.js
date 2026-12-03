import 'dotenv/config';

const requireValue = (name, fallback) => {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
};

export const config = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  dataServiceUrl: requireValue('DATA_SERVICE_URL', 'http://localhost:5173'),
  internalServiceKey: requireValue('INTERNAL_SERVICE_KEY', 'development-internal-key-change-me'),
  jwtSecret: requireValue('JWT_SECRET', 'development-jwt-secret-change-me-123456'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  smtpUrl: process.env.SMTP_URL,
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID,
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN,
  twilioFromNumber: process.env.TWILIO_FROM_NUMBER,
  contactEmail: process.env.CONTACT_EMAIL ?? 'Sylas08@outlook.fr',
};
