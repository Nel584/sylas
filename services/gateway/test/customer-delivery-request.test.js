import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import { errorHandler } from '../src/middleware/errorHandler.js';

const customerId = '00000000-0000-4000-8000-000000000001';
const otherCustomerId = '00000000-0000-4000-8000-000000000002';
const providerId = '00000000-0000-4000-8000-000000000003';
const enterpriseId = '00000000-0000-4000-8000-000000000004';
const serviceId = '11111111-1111-4111-8111-111111111111';
const appointmentId = '22222222-2222-4222-8222-222222222222';
const jwtSecret = 'customer-delivery-request-test-secret-with-enough-length';
const accounts = {
  [customerId]: { id: customerId, role: 'customer', name: 'Customer', email: 'customer@example.com', is_active: true, token_version: 0 },
  [otherCustomerId]: { id: otherCustomerId, role: 'customer', name: 'Other Customer', email: 'other@example.com', is_active: true, token_version: 0 },
  [providerId]: { id: providerId, role: 'provider', name: 'Provider', email: 'provider@example.com', is_active: true, token_version: 0 },
  [enterpriseId]: { id: enterpriseId, role: 'enterprise', name: 'Enterprise', email: 'enterprise@example.com', is_active: true, token_version: 0 },
};
const appointment = {
  id: appointmentId,
  service_id: serviceId,
  customer_id: customerId,
  provider_id: providerId,
  date: '2030-04-04',
  time: '10:30:00',
  address: 'Rue des Palmiers, Zogbo, Cotonou',
  status: 'pending',
  amount: null,
  pickup_contact_name: 'Awa',
  pickup_contact_phone: '+2290102030405',
  pickup_city: 'Cotonou',
  pickup_district: 'Cadjehoun',
  pickup_address: 'Rue 123',
  recipient_name: 'Moussa',
  recipient_phone: '+2290506070809',
  destination_city: 'Cotonou',
  destination_district: 'Zogbo',
  destination_address: 'Rue des Palmiers',
  package_type: 'small',
  notes: 'Appeler à l’arrivée',
};
const validInput = {
  service_id: serviceId,
  date: '2030-04-04',
  time: '10:30',
  pickup_contact_name: 'Awa',
  pickup_contact_phone: '+229 01 02 03 04 05',
  pickup_city: 'Cotonou',
  pickup_district: 'Cadjehoun',
  pickup_address: 'Rue 123',
  recipient_name: 'Moussa',
  recipient_phone: '+229 05 06 07 08 09',
  destination_city: 'Cotonou',
  destination_district: 'Zogbo',
  destination_address: 'Rue des Palmiers',
  package_type: 'small',
  notes: 'Appeler à l’arrivée',
};
const submittedAppointments = [];
const customerScopes = [];

process.env.DATA_SERVICE_URL = 'http://127.0.0.1:0';
process.env.INTERNAL_SERVICE_KEY = 'customer-delivery-request-test-internal-key';
process.env.JWT_SECRET = jwtSecret;
process.env.NODE_ENV = 'test';

const dataApp = express();
dataApp.use(express.json());
dataApp.get('/internal/users/:id/', (req, res) => {
  const account = accounts[req.params.id];
  return account ? res.json(account) : res.status(404).json({ message: 'Not found' });
});
dataApp.get(`/internal/services/${serviceId}/`, (_req, res) => res.json({
  id: serviceId,
  provider: providerId,
  is_active: true,
}));
dataApp.get('/internal/appointments/', (req, res) => {
  customerScopes.push(req.query.customer);
  return res.json([appointment]);
});
dataApp.get(`/internal/appointments/${appointmentId}/`, (_req, res) => res.json(appointment));
dataApp.post('/internal/appointments/', (req, res) => {
  submittedAppointments.push(req.body);
  return res.status(201).json({ ...appointment, customer_id: req.body.customer_id });
});

const dataServer = dataApp.listen(0, '127.0.0.1');
await new Promise((resolve) => dataServer.once('listening', resolve));
process.env.DATA_SERVICE_URL = `http://127.0.0.1:${dataServer.address().port}`;

const { default: appointmentRoutes } = await import('../src/routes/appointments.js');
const apiApp = express();
apiApp.use(express.json());
apiApp.set('io', { to: () => ({ emit: () => {} }) });
apiApp.use('/api/appointments', appointmentRoutes);
apiApp.use(errorHandler);
const apiServer = apiApp.listen(0, '127.0.0.1');
await new Promise((resolve) => apiServer.once('listening', resolve));

after(async () => {
  await Promise.all([dataServer, apiServer].map((server) => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
});

const request = (accountId, path = '', body, method = body ? 'POST' : 'GET') => fetch(`http://127.0.0.1:${apiServer.address().port}/api/appointments${path}`, {
  method,
  headers: {
    Authorization: `Bearer ${jwt.sign({ sub: accountId, token_version: 0 }, jwtSecret)}`,
    ...(body ? { 'Content-Type': 'application/json' } : {}),
  },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

test('delivery creation takes the customer identity from the session and stores the complete route', async () => {
  const response = await request(customerId, '', { ...validInput, customer_id: otherCustomerId, provider_id: otherCustomerId });
  const created = await response.json();
  assert.equal(response.status, 201, JSON.stringify(created));
  assert.equal(created.id, appointmentId);
  assert.equal(created.amount, null);
  assert.equal(submittedAppointments[0].customer_id, customerId);
  assert.equal(submittedAppointments[0].provider_id, providerId);
  assert.equal(submittedAppointments[0].address, 'Rue des Palmiers, Zogbo, Cotonou');
  assert.equal(submittedAppointments[0].pickup_contact_phone, '+2290102030405');
  assert.equal(submittedAppointments[0].recipient_phone, '+2290506070809');
  assert.equal('payment_operator' in submittedAppointments[0], false);

  const enterpriseResponse = await request(enterpriseId, '', validInput);
  assert.equal(enterpriseResponse.status, 201);
  assert.equal(submittedAppointments[1].customer_id, enterpriseId);
});

test('delivery creation rejects missing fields and identical pickup and destination addresses', async () => {
  const submittedCount = submittedAppointments.length;
  const missingFieldResponse = await request(customerId, '', { ...validInput, recipient_name: '' });
  assert.equal(missingFieldResponse.status, 400);

  const sameAddressResponse = await request(customerId, '', {
    ...validInput,
    destination_city: validInput.pickup_city,
    destination_district: validInput.pickup_district,
    destination_address: validInput.pickup_address,
  });
  assert.equal(sameAddressResponse.status, 400);

  const providerResponse = await request(providerId, '', validInput);
  assert.equal(providerResponse.status, 403);
  assert.equal(submittedAppointments.length, submittedCount);
});

test('customer appointment list is scoped to the authenticated customer and details reject other customers', async () => {
  const listResponse = await request(customerId);
  assert.equal(listResponse.status, 200);
  assert.deepEqual(customerScopes, [customerId]);

  const foreignDetailResponse = await request(otherCustomerId, `/${appointmentId}`);
  assert.equal(foreignDetailResponse.status, 403);

  const foreignUpdateResponse = await request(
    otherCustomerId,
    `/${appointmentId}/status`,
    { status: 'cancelled' },
    'PATCH',
  );
  assert.equal(foreignUpdateResponse.status, 403);
});
