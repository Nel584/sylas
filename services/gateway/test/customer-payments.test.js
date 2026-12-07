import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';

const customerId = '00000000-0000-4000-8000-000000000001';
const providerId = '00000000-0000-4000-8000-000000000002';
const jwtSecret = 'customer-payment-test-secret-with-enough-length';
const accounts = {
  [customerId]: { id: customerId, role: 'customer', name: 'Customer', email: 'customer@example.com', is_active: true, token_version: 0 },
  [providerId]: { id: providerId, role: 'provider', name: 'Provider', email: 'provider@example.com', is_active: true, token_version: 0 },
};
const paymentScopes = [];

process.env.DATA_SERVICE_URL = 'http://127.0.0.1:0';
process.env.INTERNAL_SERVICE_KEY = 'customer-payment-test-internal-key';
process.env.JWT_SECRET = jwtSecret;
process.env.NODE_ENV = 'test';

const dataApp = express();
dataApp.get('/internal/users/:id/', (req, res) => {
  const account = accounts[req.params.id];
  return account ? res.json(account) : res.status(404).json({ message: 'Not found' });
});
dataApp.get('/internal/payments/', (req, res) => {
  paymentScopes.push(req.query.customer_id);
  return res.json([{
    id: '33333333-3333-4333-8333-333333333333',
    reference: 'SYL-0123456789AB',
    appointment_id: '44444444-4444-4444-8444-444444444444',
    amount: '1500.00',
    operator: 'mtn',
    phone_masked: '+229********89',
    status: 'pending',
  }]);
});

const dataServer = dataApp.listen(0, '127.0.0.1');
await new Promise((resolve) => dataServer.once('listening', resolve));
process.env.DATA_SERVICE_URL = `http://127.0.0.1:${dataServer.address().port}`;

const { default: paymentRoutes } = await import('../src/routes/payments.js');
const apiApp = express();
apiApp.use('/api/payments', paymentRoutes);
const apiServer = apiApp.listen(0, '127.0.0.1');
await new Promise((resolve) => apiServer.once('listening', resolve));

after(async () => {
  await Promise.all([dataServer, apiServer].map((server) => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
});

const request = (accountId) => fetch(`http://127.0.0.1:${apiServer.address().port}/api/payments`, {
  headers: { Authorization: `Bearer ${jwt.sign({ sub: accountId, token_version: 0 }, jwtSecret)}` },
});

test('customers can only request their own payment list', async () => {
  const response = await request(customerId);
  assert.equal(response.status, 200);
  const payments = await response.json();
  assert.equal(payments.length, 1);
  assert.equal(payments[0].status, 'pending');
  assert.deepEqual(paymentScopes, [customerId]);

  const providerResponse = await request(providerId);
  assert.equal(providerResponse.status, 403);
  assert.deepEqual(paymentScopes, [customerId]);
});
