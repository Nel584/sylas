import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { after, test } from 'node:test';
import express from 'express';

const originalFetch = globalThis.fetch;
const challengeId = '11111111-1111-4111-8111-111111111111';
const challengeCodes = new Map();
const sentMessages = [];
let currentChallenge;
const users = new Map();

const upstream = express();
upstream.use(express.json());
upstream.get('/internal/users/by-email/', (req, res) => {
  const user = users.get(req.query.email.toLowerCase());
  if (!user) return res.status(404).json({ message: 'Not found' });
  return res.json(user);
});
upstream.post('/internal/auth-otp-challenges/', (req, res) => {
  currentChallenge = req.body;
  challengeCodes.set(challengeId, req.body.code_hash);
  res.status(201).json({ id: challengeId, phone: req.body.phone || '+2290123456789' });
});
upstream.post('/internal/auth-otp-challenges/:id/verify/', (req, res) => {
  if (challengeCodes.get(req.params.id) !== req.body.code_hash) {
    return res.status(400).json({ message: 'Invalid code' });
  }
  const user = {
      id: '22222222-2222-4222-8222-222222222222',
      name: currentChallenge.name ?? 'Existing Provider',
      email: currentChallenge.email,
      role: currentChallenge.role ?? 'provider',
      phone: currentChallenge.phone || '+2290123456789',
      city: currentChallenge.city ?? 'Cotonou',
      password_hash: currentChallenge.password_hash,
      token_version: 0,
      is_active: true,
  };
  users.set(user.email, user);
  return res.json({ user });
});
const upstreamServer = upstream.listen(0, '127.0.0.1');
await new Promise((resolve) => upstreamServer.once('listening', resolve));

process.env.DATA_SERVICE_URL = `http://127.0.0.1:${upstreamServer.address().port}`;
process.env.INTERNAL_SERVICE_KEY = 'auth-otp-test-internal-key';
process.env.JWT_SECRET = 'auth-otp-test-jwt-secret';
process.env.TWILIO_ACCOUNT_SID = 'AC00000000000000000000000000000000';
process.env.TWILIO_AUTH_TOKEN = 'auth-otp-test-token';
process.env.TWILIO_FROM_NUMBER = '+15005550006';
process.env.NODE_ENV = 'test';

globalThis.fetch = async (input, init) => {
  if (String(input).startsWith('https://api.twilio.com/')) {
    sentMessages.push(new URLSearchParams(init.body).get('Body'));
    return { ok: true, status: 201 };
  }
  return originalFetch(input, init);
};

const { default: authRoutes } = await import('../src/routes/auth.js');
const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const apiUrl = `http://127.0.0.1:${server.address().port}/api/auth`;

after(async () => {
  globalThis.fetch = originalFetch;
  await Promise.all([server, upstreamServer].map((instance) => new Promise((resolve, reject) => {
    instance.close((error) => error ? reject(error) : resolve());
  })));
});

test('registration verifies SMS then email and password log in without sending another SMS', async () => {
  const registration = await originalFetch(`${apiUrl}/otp/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      flow: 'register',
      role: 'provider',
      email: 'provider@example.com',
      name: 'New Provider',
      phone: '+2290123456789',
      password: 'StrongPass123!',
    }),
  });
  assert.equal(registration.status, 202);
  const registrationRequest = await registration.json();
  assert.equal(registrationRequest.phoneHint.endsWith('89'), true);
  assert.match(sentMessages[0], /Votre code Sylas est \d{6}/);

  const registrationCode = sentMessages[0].match(/\d{6}/)[0];
  const registrationHash = createHmac('sha256', process.env.JWT_SECRET).update(registrationCode).digest('hex');
  challengeCodes.set(challengeId, registrationHash);
  const registered = await originalFetch(`${apiUrl}/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestId: registrationRequest.requestId, code: registrationCode }),
  });
  assert.equal(registered.status, 200);
  const registeredSession = await registered.json();
  assert.equal(registeredSession.user.role, 'provider');
  assert.equal('password_hash' in registeredSession.user, false);
  assert.ok(registeredSession.token);

  const wrongPassword = await originalFetch(`${apiUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'provider@example.com', password: 'WrongPass123!' }),
  });
  assert.equal(wrongPassword.status, 401);

  const login = await originalFetch(`${apiUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'provider@example.com', password: 'StrongPass123!' }),
  });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).user.email, 'provider@example.com');
  assert.equal(sentMessages.length, 1);
});
