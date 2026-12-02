import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import express from 'express';

process.env.DATA_SERVICE_URL = 'http://127.0.0.1:9';
process.env.INTERNAL_SERVICE_KEY = 'password-reset-test-internal-key';
process.env.JWT_SECRET = 'password-reset-test-secret-with-enough-length';
process.env.SMTP_URL = '';
process.env.NODE_ENV = 'test';

const { default: authRoutes } = await import('../src/routes/auth.js');
const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));

after(async () => new Promise((resolve, reject) => {
  server.close((error) => error ? reject(error) : resolve());
}));

test('password recovery reports that email delivery is unavailable when SMTP is not configured', async () => {
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/password-reset/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'courier@example.com' }),
  });

  assert.equal(response.status, 503);
  assert.match((await response.json()).message, /service d’envoi n’est pas configuré/i);
});
