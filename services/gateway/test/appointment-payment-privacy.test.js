import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';

const customerId = '00000000-0000-4000-8000-000000000001';
const providerId = '00000000-0000-4000-8000-000000000002';
const jwtSecret = 'appointment-payment-test-secret-with-enough-length';
const accounts = {
  [customerId]: { id: customerId, role: 'customer', name: 'Customer', email: 'customer@example.com', is_active: true, token_version: 0 },
  [providerId]: { id: providerId, role: 'provider', name: 'Provider', email: 'provider@example.com', is_active: true, token_version: 0 },
};
const appointment = {
  id: '44444444-4444-4444-8444-444444444444',
  customer_id: customerId,
  provider_id: providerId,
  payment: { reference: 'SYL-0123456789AB', phone_masked: '+229********89', status: 'pending' },
};

process.env.DATA_SERVICE_URL = 'http://127.0.0.1:0';
process.env.INTERNAL_SERVICE_KEY = 'appointment-payment-test-internal-key';
process.env.JWT_SECRET = jwtSecret;
process.env.NODE_ENV = 'test';

const dataApp = express();
dataApp.get('/internal/users/:id/', (req, res) => {
  const account = accounts[req.params.id];
  return account ? res.json(account) : res.status(404).json({ message: 'Not found' });
});
dataApp.get('/internal/appointments/', (_req, res) => res.json([appointment]));
dataApp.get('/internal/appointments/:id/', (_req, res) => res.json(appointment));

const dataServer = dataApp.listen(0, '127.0.0.1');
await new Promise((resolve) => dataServer.once('listening', resolve));
process.env.DATA_SERVICE_URL = `http://127.0.0.1:${dataServer.address().port}`;

const { default: appointmentRoutes } = await import('../src/routes/appointments.js');
const apiApp = express();
apiApp.use('/api/appointments', appointmentRoutes);
const apiServer = apiApp.listen(0, '127.0.0.1');
await new Promise((resolve) => apiServer.once('listening', resolve));

after(async () => {
  await Promise.all([dataServer, apiServer].map((server) => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
});

const request = (accountId, path = '') => fetch(`http://127.0.0.1:${apiServer.address().port}/api/appointments${path}`, {
  headers: { Authorization: `Bearer ${jwt.sign({ sub: accountId, token_version: 0 }, jwtSecret)}` },
});

test('appointment payments are visible to customers but hidden from providers', async () => {
  const customerResponse = await request(customerId);
  assert.equal(customerResponse.status, 200);
  assert.equal((await customerResponse.json())[0].payment.reference, appointment.payment.reference);

  const providerResponse = await request(providerId);
  assert.equal(providerResponse.status, 200);
  assert.equal('payment' in (await providerResponse.json())[0], false);

  const providerDetailResponse = await request(providerId, `/${appointment.id}`);
  assert.equal(providerDetailResponse.status, 200);
  assert.equal('payment' in (await providerDetailResponse.json()), false);
});
