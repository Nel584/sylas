import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';

const adminId = '00000000-0000-4000-8000-000000000001';
const providerId = '00000000-0000-4000-8000-000000000002';
const withdrawalId = '00000000-0000-4000-8000-000000000003';
const jwtSecret = 'route-test-secret-with-enough-length';
const accounts = {
  [adminId]: { id: adminId, role: 'admin', name: 'Admin', email: 'admin@example.com', is_active: true, token_version: 0 },
  [providerId]: { id: providerId, role: 'provider', name: 'Provider', email: 'provider@example.com', is_active: true, token_version: 0 },
};
let statusUpdates = 0;
let userDeletions = 0;
let allUserDeletions = 0;
let withdrawalReviews = 0;
let driverListRequests = 0;
let trackingRequests = 0;
let locationUpdates = 0;
const withdrawalScopes = [];
const driverAssignments = {
  assigned_drivers: [{ id: providerId, name: 'Provider', phone: null, city: 'Cotonou', deliveries: [] }],
  service_only_drivers: [],
};
const trackingOverview = {
  deliveries: [],
  drivers: [{ id: providerId, name: 'Provider', business_name: 'Provider', phone: null, city: 'Cotonou', transport_modes: ['motorcycle'], location: null }],
  records: [],
};

process.env.DATA_SERVICE_URL = 'http://127.0.0.1:0';
process.env.INTERNAL_SERVICE_KEY = 'route-test-internal-key';
process.env.JWT_SECRET = jwtSecret;
process.env.NODE_ENV = 'test';

const dataApp = express();
dataApp.use(express.json());
dataApp.get('/internal/users/:id/', (req, res) => res.json(accounts[req.params.id] ?? {}));
dataApp.get('/internal/admin/users/', (_req, res) => res.json([]));
dataApp.get('/internal/admin/drivers/', (_req, res) => {
  driverListRequests += 1;
  return res.json(driverAssignments);
});
dataApp.get('/internal/admin/tracking/', (_req, res) => {
  trackingRequests += 1;
  return res.json(trackingOverview);
});
dataApp.post('/internal/provider-profiles/:id/location/', (req, res) => {
  locationUpdates += 1;
  return res.json({
    provider_id: req.params.id,
    latitude: req.body.latitude,
    longitude: req.body.longitude,
    accuracy_m: req.body.accuracy_m ?? null,
    updated_at: '2026-12-09T16:30:00Z',
    active_appointment_ids: [],
  });
});
dataApp.patch('/internal/admin/users/:id/status/', (req, res) => {
  statusUpdates += 1;
  return res.json({ ...accounts[req.params.id], is_active: req.body.is_active });
});
dataApp.delete('/internal/admin/users/delete-all/', (_req, res) => {
  allUserDeletions += 1;
  return res.json({ deleted_count: 2 });
});
dataApp.delete('/internal/admin/users/:id/', (_req, res) => {
  userDeletions += 1;
  return res.status(204).end();
});
dataApp.get('/internal/withdrawals/', (req, res) => {
  withdrawalScopes.push(req.query.provider_id ?? 'all');
  return res.json([]);
});
dataApp.get('/internal/provider-earnings/', (_req, res) => res.json({ completed_total: 0, available_balance: 0 }));
dataApp.patch('/internal/withdrawals/:id/', (req, res) => {
  withdrawalReviews += 1;
  return res.json({ id: req.params.id, status: req.body.status });
});

const dataServer = dataApp.listen(0, '127.0.0.1');
await new Promise((resolve) => dataServer.once('listening', resolve));
process.env.DATA_SERVICE_URL = `http://127.0.0.1:${dataServer.address().port}`;

const [{ default: adminRoutes }, { default: providerRoutes }, { default: withdrawalRoutes }, { errorHandler }] = await Promise.all([
  import('../src/routes/admin.js'),
  import('../src/routes/provider.js'),
  import('../src/routes/withdrawals.js'),
  import('../src/middleware/errorHandler.js'),
]);

const apiApp = express();
apiApp.use(express.json());
apiApp.use('/api/admin', adminRoutes);
apiApp.use('/api/provider', providerRoutes);
apiApp.use('/api/withdrawals', withdrawalRoutes);
apiApp.use(errorHandler);
const apiServer = apiApp.listen(0, '127.0.0.1');
await new Promise((resolve) => apiServer.once('listening', resolve));

after(async () => {
  await Promise.all([
    new Promise((resolve, reject) => dataServer.close((error) => error ? reject(error) : resolve())),
    new Promise((resolve, reject) => apiServer.close((error) => error ? reject(error) : resolve())),
  ]);
});

const request = (path, roleId, init = {}) => fetch(`http://127.0.0.1:${apiServer.address().port}${path}`, {
  ...init,
  headers: {
    Authorization: `Bearer ${jwt.sign({ sub: roleId, token_version: 0 }, jwtSecret)}`,
    'Content-Type': 'application/json',
    ...init.headers,
  },
});

test('only admins can change account status or process provider withdrawals', async () => {
  const providerStatus = await request(`/api/admin/users/${providerId}/status`, providerId, {
    method: 'PATCH',
    body: JSON.stringify({ is_active: false }),
  });
  assert.equal(providerStatus.status, 403);
  assert.equal(statusUpdates, 0);

  const adminStatus = await request(`/api/admin/users/${providerId}/status`, adminId, {
    method: 'PATCH',
    body: JSON.stringify({ is_active: false }),
  });
  assert.equal(adminStatus.status, 200);
  assert.equal(statusUpdates, 1);

  const providerReview = await request(`/api/withdrawals/${withdrawalId}`, providerId, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'paid' }),
  });
  assert.equal(providerReview.status, 403);
  assert.equal(withdrawalReviews, 0);

  const adminReview = await request(`/api/withdrawals/${withdrawalId}`, adminId, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'paid' }),
  });
  assert.equal(adminReview.status, 200);
  assert.equal(withdrawalReviews, 1);
});

test('only admins can retrieve driver assignments', async () => {
  const providerResponse = await request('/api/admin/drivers', providerId);
  assert.equal(providerResponse.status, 403);
  assert.equal(driverListRequests, 0);

  const adminResponse = await request('/api/admin/drivers', adminId);
  assert.equal(adminResponse.status, 200);
  assert.deepEqual(await adminResponse.json(), driverAssignments);
  assert.equal(driverListRequests, 1);
});

test('only admins can permanently delete user accounts', async () => {
  const providerDelete = await request(`/api/admin/users/${providerId}`, providerId, {
    method: 'DELETE',
  });
  assert.equal(providerDelete.status, 403);
  assert.equal(userDeletions, 0);

  const adminDelete = await request(`/api/admin/users/${providerId}`, adminId, {
    method: 'DELETE',
  });
  assert.equal(adminDelete.status, 204);
  assert.equal(userDeletions, 1);
});

test('only admins can permanently delete all non-admin accounts', async () => {
  const providerDelete = await request('/api/admin/users/delete-all', providerId, {
    method: 'DELETE',
  });
  assert.equal(providerDelete.status, 403);
  assert.equal(allUserDeletions, 0);

  const adminDelete = await request('/api/admin/users/delete-all', adminId, {
    method: 'DELETE',
  });
  assert.equal(adminDelete.status, 200);
  assert.deepEqual(await adminDelete.json(), { deleted_count: 2 });
  assert.equal(allUserDeletions, 1);
});

test('providers are scoped to their withdrawals while admins can list all requests', async () => {
  const providerResponse = await request('/api/withdrawals', providerId);
  assert.equal(providerResponse.status, 200);
  assert.deepEqual(await providerResponse.json(), {
    requests: [],
    completed_total: 0,
    available_balance: 0,
  });

  const customerResponse = await request('/api/withdrawals', adminId);
  assert.equal(customerResponse.status, 200);
  assert.deepEqual(await customerResponse.json(), []);
  assert.deepEqual(withdrawalScopes, [providerId, 'all']);
});

test('only admins can fetch tracking overview and only providers can update GPS location', async () => {
  const providerTracking = await request('/api/admin/tracking', providerId);
  assert.equal(providerTracking.status, 403);
  assert.equal(trackingRequests, 0);

  const adminTracking = await request('/api/admin/tracking', adminId);
  assert.equal(adminTracking.status, 200);
  assert.deepEqual(await adminTracking.json(), trackingOverview);
  assert.equal(trackingRequests, 1);

  const adminPing = await request('/api/provider/location', adminId, {
    method: 'POST',
    body: JSON.stringify({ latitude: 6.37, longitude: 2.39 }),
  });
  assert.equal(adminPing.status, 403);
  assert.equal(locationUpdates, 0);

  const invalidPing = await request('/api/provider/location', providerId, {
    method: 'POST',
    body: JSON.stringify({ latitude: 120, longitude: 2.39 }),
  });
  assert.equal(invalidPing.status, 400);
  assert.equal(locationUpdates, 0);

  const validPing = await request('/api/provider/location', providerId, {
    method: 'POST',
    body: JSON.stringify({ latitude: 6.3703, longitude: 2.3912, accuracy_m: 15 }),
  });
  assert.equal(validPing.status, 200);
  assert.equal(locationUpdates, 1);
});
