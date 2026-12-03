const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

// Valeurs de test pour ne pas dépendre du fichier .env local
process.env.JWT_SECRET = 'test-secret-key-for-automated-suite-only';
process.env.JWT_EXPIRES_IN = '1h';

const createApp = require('../app');

describe('Authentification (/api/auth)', () => {
  let server;
  let baseUrl;
  let tempDataDir;

  before(async () => {
    tempDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bibliotheque-auth-'));
    const app = createApp({ dataDir: tempDataDir });

    await new Promise((resolve) => {
      // Port 0 : le système choisit un port libre, sans conflit avec le serveur principal
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  beforeEach(async () => {
    await fs.writeFile(path.join(tempDataDir, 'users.json'), '[]\n', 'utf8');
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tempDataDir, { recursive: true, force: true });
  });

  it('crée un compte valide (201) sans renvoyer le mot de passe', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Awa Koné',
        email: 'awa@ecole.org',
        password: 'secret123',
      }),
    });
    const data = await res.json();

    assert.equal(res.status, 201);
    assert.equal(data.user.fullName, 'Awa Koné');
    assert.equal(data.user.email, 'awa@ecole.org');
    assert.equal(typeof data.user.id, 'number');
    assert.equal(data.user.password, undefined);
  });

  it('refuse une inscription avec un e-mail déjà utilisé (409)', async () => {
    const payload = {
      fullName: 'Awa Koné',
      email: 'awa@ecole.org',
      password: 'secret123',
    };

    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    assert.equal(res.status, 409);
  });

  it('refuse une inscription avec champs manquants, e-mail invalide ou mot de passe trop court (400)', async () => {
    const invalidPayloads = [
      { fullName: '', email: 'awa@ecole.org', password: 'secret123' },
      { fullName: 'Awa Koné', email: 'pas-un-email', password: 'secret123' },
      { fullName: 'Awa Koné', email: 'awa@ecole.org', password: '123' },
    ];

    for (const payload of invalidPayloads) {
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(res.status, 400);
    }
  });

  it('refuse un corps JSON mal formé (400)', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"fullName": "Awa"',
    });

    assert.equal(res.status, 400);
  });

  it('connecte un utilisateur valide (200) et renvoie un JWT', async () => {
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Awa Koné',
        email: 'awa@ecole.org',
        password: 'secret123',
      }),
    });

    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'awa@ecole.org',
        password: 'secret123',
      }),
    });
    const data = await res.json();

    assert.equal(res.status, 200);
    assert.equal(typeof data.token, 'string');
    assert.equal(data.token.split('.').length, 3);
  });

  it('renvoie 401 avec le même message pour un e-mail inconnu ou un mauvais mot de passe', async () => {
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Awa Koné',
        email: 'awa@ecole.org',
        password: 'secret123',
      }),
    });

    const unknownEmailRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'inconnu@ecole.org', password: 'secret123' }),
    });
    const wrongPasswordRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'awa@ecole.org', password: 'mauvaisPassword' }),
    });

    const unknownBody = await unknownEmailRes.json();
    const wrongBody = await wrongPasswordRes.json();

    assert.equal(unknownEmailRes.status, 401);
    assert.equal(wrongPasswordRes.status, 401);
    assert.equal(unknownBody.error, wrongBody.error);
  });

  it('retourne le profil (200) sans mot de passe avec un JWT valide', async () => {
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Awa Koné',
        email: 'awa@ecole.org',
        password: 'secret123',
      }),
    });

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'awa@ecole.org', password: 'secret123' }),
    });
    const { token } = await loginRes.json();

    const profileRes = await fetch(`${baseUrl}/api/auth/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const profile = await profileRes.json();

    assert.equal(profileRes.status, 200);
    assert.equal(profile.user.email, 'awa@ecole.org');
    assert.equal(profile.user.fullName, 'Awa Koné');
    assert.equal(profile.user.password, undefined);
  });

  it('refuse l’accès au profil sans jeton ou avec un jeton invalide (401)', async () => {
    const noTokenRes = await fetch(`${baseUrl}/api/auth/profile`);
    const badTokenRes = await fetch(`${baseUrl}/api/auth/profile`, {
      headers: { Authorization: 'Bearer faux.jeton.invalide' },
    });

    assert.equal(noTokenRes.status, 401);
    assert.equal(badTokenRes.status, 401);
  });
});
