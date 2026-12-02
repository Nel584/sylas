import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import express from 'express';
import { errorHandler } from '../src/middleware/errorHandler.js';

process.env.DATA_SERVICE_URL = 'http://127.0.0.1:9';
process.env.INTERNAL_SERVICE_KEY = 'contact-test-internal-key';
process.env.JWT_SECRET = 'contact-test-secret-with-enough-length';
process.env.SMTP_URL = '';
process.env.CONTACT_EMAIL = 'contact@example.com';
process.env.NODE_ENV = 'test';

const { default: contactRoutes } = await import('../src/routes/contact.js');
const app = express();
app.use(express.json());
app.use('/api/contact', contactRoutes);
app.use(errorHandler);
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));

after(async () => new Promise((resolve, reject) => {
  server.close((error) => error ? reject(error) : resolve());
}));

test('contact form reports an unavailable email service instead of a false success', async () => {
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Awa Mensah',
      email: 'awa@example.com',
      subject: 'Question sur une livraison',
      message: 'Bonjour, je souhaite obtenir des informations sur ma livraison.',
    }),
  });

  assert.equal(response.status, 503);
  assert.match((await response.json()).message, /écrivez-nous directement à contact@example\.com/i);
});

test('contact form rejects incomplete messages', async () => {
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'A', email: 'invalid', subject: '', message: '' }),
  });

  assert.equal(response.status, 400);
});
