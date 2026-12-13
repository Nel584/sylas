import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import { errorHandler } from '../src/middleware/errorHandler.js';

const providerId = '00000000-0000-4000-8000-000000000003';
const customerId = '00000000-0000-4000-8000-000000000001';
const appointmentId = '22222222-2222-4222-8222-222222222222';
const jwtSecret = 'delivery-vehicle-snapshot-test-secret-with-enough-length';
const savedUpdates = [];
const account = { id: providerId, role: 'provider', name: 'Livreur Test', email: 'driver@example.com', is_active: true, token_version: 0 };
const assignedDelivery = {
  id: appointmentId,
  customer_id: customerId,
  customer_name: 'Client Test',
  customer_email: 'customer@example.com',
  provider_id: providerId,
  provider_email: account.email,
  status: 'confirmed',
  date: '2020-04-04',
  time: '10:30:00',
};

process.env.DATA_SERVICE_URL = 'http://127.0.0.1:0';
process.env.INTERNAL_SERVICE_KEY = 'delivery-vehicle-snapshot-internal-key';
process.env.JWT_SECRET = jwtSecret;
process.env.NODE_ENV = 'test';
process.env.SMTP_URL = '';

const dataApp = express();
dataApp.use(express.json());
dataApp.get(`/internal/users/${providerId}/`, (_req, res) => res.json(account));
dataApp.get(`/internal/appointments/${appointmentId}/`, (_req, res) => res.json(assignedDelivery));
dataApp.get(`/internal/provider-profiles/${providerId}/`, (_req, res) => res.json({
  transport_modes: ['motorcycle', 'bicycle'],
  vehicle_make_model: 'Yamaha Crypton',
  vehicle_registration: 'AB-123-CD',
  vehicle_verification_status: 'verified',
  vehicle_verified_at: '2026-12-01T08:00:00Z',
  vehicle_verification_note: 'Pièces contrôlées',
  documents: {
    motorcycle_document: { uploaded: true },
    driver_license_document: { uploaded: true },
  },
}));
dataApp.patch(`/internal/appointments/${appointmentId}/`, (req, res) => {
  savedUpdates.push(req.body);
  return res.json({ ...assignedDelivery, ...req.body });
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

const startDelivery = (transportMode) => fetch(`http://127.0.0.1:${apiServer.address().port}/api/appointments/${appointmentId}/status`, {
  method: 'PATCH',
  headers: {
    Authorization: `Bearer ${jwt.sign({ sub: providerId, token_version: 0 }, jwtSecret)}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ status: 'in_progress', ...(transportMode ? { transport_mode: transportMode } : {}) }),
});

test('starting a delivery requires a declared vehicle and snapshots its recorded details', async () => {
  const missingMode = await startDelivery();
  assert.equal(missingMode.status, 400);
  const unsupportedMode = await startDelivery('car');
  assert.equal(unsupportedMode.status, 400);
  assert.equal(savedUpdates.length, 0);

  const response = await startDelivery('bicycle');
  assert.equal(response.status, 200);
  assert.equal(savedUpdates.length, 1);
  assert.equal(savedUpdates[0].used_transport_mode, 'bicycle');
  assert.equal(savedUpdates[0].used_vehicle_make_model, 'Yamaha Crypton');
  assert.equal(savedUpdates[0].used_vehicle_registration, 'AB-123-CD');
  assert.equal(savedUpdates[0].used_vehicle_verification_status, 'verified');
  assert.equal(savedUpdates[0].used_vehicle_verified_at, '2026-12-01T08:00:00Z');
  assert.equal(savedUpdates[0].used_vehicle_verification_note, 'Pièces contrôlées');
  assert.equal(savedUpdates[0].used_vehicle_document_recorded, true);
  assert.equal(savedUpdates[0].used_driver_license_recorded, true);
  assert.ok(savedUpdates[0].actual_start_at);
});
