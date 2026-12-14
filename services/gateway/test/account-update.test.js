import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import { errorHandler } from '../src/middleware/errorHandler.js';

const userId = '44444444-4444-4444-8444-444444444444';
const account = {
  id: userId,
  name: 'Marie Dupont',
  email: 'marie@example.com',
  phone: '+2290123456789',
  role: 'customer',
  city: 'Cotonou',
  password_hash: 'hashed-password',
  token_version: 0,
  is_active: true,
};

const upstream = express();
upstream.use(express.json());
upstream.get(`/internal/users/${userId}/`, (_req, res) => res.json(account));
upstream.patch(`/internal/users/${userId}/`, (req, res) => {
  if (req.body.email === 'taken@example.com') {
    return res.status(400).json({ email: ['An account with this email already exists.'] });
  }
  Object.assign(account, req.body.phone === '' ? { ...req.body, phone: null } : req.body);
  return res.json(account);
});
const upstreamServer = upstream.listen(0, '127.0.0.1');
await new Promise((resolve) => upstreamServer.once('listening', resolve));

process.env.DATA_SERVICE_URL = `http://127.0.0.1:${upstreamServer.address().port}`;
process.env.INTERNAL_SERVICE_KEY = 'account-update-test-internal-key';
process.env.JWT_SECRET = 'account-update-test-jwt-secret';
process.env.NODE_ENV = 'test';

const { default: authRoutes } = await import('../src/routes/auth.js');
const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use(errorHandler);
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const apiUrl = `http://127.0.0.1:${server.address().port}/api/auth`;
const token = jwt.sign(
  { sub: userId, role: account.role, email: account.email, name: account.name, token_version: 0 },
  process.env.JWT_SECRET,
);

after(async () => {
  await Promise.all([server, upstreamServer].map((instance) => new Promise((resolve, reject) => {
    instance.close((error) => error ? reject(error) : resolve());
  })));
});

test('un utilisateur connecté peut modifier ses informations de compte', async () => {
  const response = await fetch(`${apiUrl}/me`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      name: 'Marie Martin',
      email: 'Marie.Martin@Example.com',
      phone: '+229 01 98 76 54 32',
      city: ' Porto-Novo ',
    }),
  });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.user.name, 'Marie Martin');
  assert.equal(result.user.email, 'marie.martin@example.com');
  assert.equal(result.user.phone, '+2290198765432');
  assert.equal(result.user.city, 'Porto-Novo');
  assert.equal(result.user.role, 'customer');
  assert.equal('password_hash' in result.user, false);
});

test('un téléphone vide efface le numéro, sans changer le rôle', async () => {
  const response = await fetch(`${apiUrl}/me`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ phone: '' }),
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).user.phone, null);
  assert.equal(account.role, 'customer');
});

test('les champs non autorisés et les requêtes vides sont rejetés', async () => {
  const roleEscalation = await fetch(`${apiUrl}/me`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ role: 'admin' }),
  });
  assert.equal(roleEscalation.status, 400);
  assert.equal(account.role, 'customer');

  const empty = await fetch(`${apiUrl}/me`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({}),
  });
  assert.equal(empty.status, 400);

  const invalidPhone = await fetch(`${apiUrl}/me`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ phone: '0123' }),
  });
  assert.equal(invalidPhone.status, 400);
});

test('un e-mail déjà utilisé est rejeté et la modification sans jeton est refusée', async () => {
  const duplicate = await fetch(`${apiUrl}/me`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ email: 'taken@example.com' }),
  });
  assert.equal(duplicate.status, 400);

  const anonymous = await fetch(`${apiUrl}/me`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Sans Compte' }),
  });
  assert.equal(anonymous.status, 401);
});
