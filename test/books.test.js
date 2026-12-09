const { describe, it, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const jwt = require('jsonwebtoken');

// Valeurs de test pour ne pas dépendre du fichier .env local
process.env.JWT_SECRET = 'test-secret-key-for-automated-suite-only';
process.env.JWT_EXPIRES_IN = '1h';

const createApp = require('../app');

const AUTH_TOKEN = jwt.sign(
  { id: 1, email: 'admin@ecole.org' },
  process.env.JWT_SECRET,
  { expiresIn: '1h' },
);

const SAMPLE_BOOKS = [
  {
    id: 1,
    title: 'JavaScript moderne',
    author: 'Marijn Haverbeke',
    category: 'Informatique',
    year: 2024,
    quantity: 4,
  },
  {
    id: 2,
    title: 'Histoire de la Côte d’Ivoire',
    author: 'Jean-Noël Loucou',
    category: 'Histoire',
    year: 2012,
    quantity: 2,
  },
];

describe('Livres (/api/books)', () => {
  let server;
  let baseUrl;
  let tempDataDir;

  before(async () => {
    tempDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bibliotheque-books-'));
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
    // Chaque test repart avec les mêmes deux livres dans le dossier temporaire
    await fs.writeFile(path.join(tempDataDir, 'books.json'),
      `${JSON.stringify(SAMPLE_BOOKS, null, 2)}\n`,
      'utf8',
    );
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tempDataDir, { recursive: true, force: true });
  });

  it('retourne la liste des livres (200) sans authentification', async () => {
    const res = await fetch(`${baseUrl}/api/books`);
    const data = await res.json();

    assert.equal(res.status, 200);
    assert.equal(Array.isArray(data.books), true);
    assert.equal(data.books.length, 2);
    assert.equal(data.books[0].title, 'JavaScript moderne');
  });

  it('retourne le détail d’un livre existant (200)', async () => {
    const res = await fetch(`${baseUrl}/api/books/1`);
    const data = await res.json();

    assert.equal(res.status, 200);
    assert.equal(data.book.id, 1);
    assert.equal(data.book.title, 'JavaScript moderne');
    assert.equal(data.book.quantity, 4);
  });

  it('renvoie 404 pour un livre inexistant', async () => {
    const res = await fetch(`${baseUrl}/api/books/999`);
    const data = await res.json();

    assert.equal(res.status, 404);
    assert.equal(typeof data.error, 'string');
  });

  it('renvoie 400 pour un identifiant de livre invalide', async () => {
    const invalidIds = ['abc', '0', '-3', '1.5'];

    for (const invalidId of invalidIds) {
      const res = await fetch(`${baseUrl}/api/books/${invalidId}`);
      const data = await res.json();

      assert.equal(res.status, 400);
      assert.equal(typeof data.error, 'string');
    }
  });

  it('refuse l’ajout d’un livre sans jeton (401)', async () => {
    const res = await fetch(`${baseUrl}/api/books`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Les Soleils des indépendances',
        author: 'Ahmadou Kourouma',
        category: 'Littérature',
        year: 1968,
        quantity: 3,
      }),
    });

    assert.equal(res.status, 401);
  });

  it('ajoute un livre (201) avec un JWT valide et le persiste', async () => {
    const res = await fetch(`${baseUrl}/api/books`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${AUTH_TOKEN}`,
      },
      body: JSON.stringify({
        title: 'Les Soleils des indépendances',
        author: 'Ahmadou Kourouma',
        category: 'Littérature',
        year: 1968,
        quantity: 3,
      }),
    });
    const data = await res.json();

    assert.equal(res.status, 201);
    assert.equal(data.book.id, 3);
    assert.equal(data.book.title, 'Les Soleils des indépendances');
    assert.equal(data.book.quantity, 3);

    const checkRes = await fetch(`${baseUrl}/api/books/3`);
    const checkData = await checkRes.json();
    assert.equal(checkRes.status, 200);
    assert.equal(checkData.book.title, 'Les Soleils des indépendances');
  });

  it('refuse la modification d’un livre sans jeton (401)', async () => {
    const res = await fetch(`${baseUrl}/api/books/1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'JavaScript moderne (4e éd.)',
        author: 'Marijn Haverbeke',
        category: 'Informatique',
        year: 2024,
        quantity: 7,
      }),
    });

    assert.equal(res.status, 401);
  });

  it('modifie un livre existant (200) avec un JWT valide', async () => {
    const res = await fetch(`${baseUrl}/api/books/1`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${AUTH_TOKEN}`,
      },
      body: JSON.stringify({
        title: 'JavaScript moderne (4e éd.)',
        author: 'Marijn Haverbeke',
        category: 'Informatique',
        year: 2024,
        quantity: 7,
      }),
    });
    const data = await res.json();

    assert.equal(res.status, 200);
    assert.equal(data.book.id, 1);
    assert.equal(data.book.title, 'JavaScript moderne (4e éd.)');
    assert.equal(data.book.quantity, 7);

    const checkRes = await fetch(`${baseUrl}/api/books/1`);
    const checkData = await checkRes.json();
    assert.equal(checkData.book.quantity, 7);
  });

  it('renvoie 404 ou 400 à la modification si le livre est absent ou l’id invalide', async () => {
    const payload = JSON.stringify({
      title: 'Titre',
      author: 'Auteur',
      category: 'Informatique',
      year: 2024,
      quantity: 1,
    });
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${AUTH_TOKEN}`,
    };

    const notFoundRes = await fetch(`${baseUrl}/api/books/999`, {
      method: 'PUT',
      headers,
      body: payload,
    });
    assert.equal(notFoundRes.status, 404);

    const badIdRes = await fetch(`${baseUrl}/api/books/abc`, {
      method: 'PUT',
      headers,
      body: payload,
    });
    assert.equal(badIdRes.status, 400);
  });

  it('refuse la suppression d’un livre sans jeton (401)', async () => {
    const res = await fetch(`${baseUrl}/api/books/1`, { method: 'DELETE' });
    assert.equal(res.status, 401);
  });

  it('supprime un livre existant (200) avec un JWT valide', async () => {
    const res = await fetch(`${baseUrl}/api/books/1`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${AUTH_TOKEN}` },
    });
    const data = await res.json();

    assert.equal(res.status, 200);
    assert.equal(typeof data.message, 'string');

    const checkRes = await fetch(`${baseUrl}/api/books/1`);
    assert.equal(checkRes.status, 404);
  });

  it('renvoie 404 ou 400 à la suppression si le livre est absent ou l’id invalide', async () => {
    const headers = { Authorization: `Bearer ${AUTH_TOKEN}` };

    const notFoundRes = await fetch(`${baseUrl}/api/books/999`, {
      method: 'DELETE',
      headers,
    });
    assert.equal(notFoundRes.status, 404);

    const badIdRes = await fetch(`${baseUrl}/api/books/abc`, {
      method: 'DELETE',
      headers,
    });
    assert.equal(badIdRes.status, 400);
  });

  it('filtre les livres par catégorie (insensible à la casse) via ?category=', async () => {
    const res = await fetch(`${baseUrl}/api/books?category=informatique`);
    const data = await res.json();

    assert.equal(res.status, 200);
    assert.equal(data.books.length, 1);
    assert.equal(data.books[0].title, 'JavaScript moderne');

    const emptyRes = await fetch(`${baseUrl}/api/books?category=Chimie`);
    const emptyData = await emptyRes.json();

    assert.equal(emptyRes.status, 200);
    assert.deepEqual(emptyData.books, []);
  });

  it('recherche des livres par titre (partiel et insensible à la casse) via /search?title=', async () => {
    const res = await fetch(`${baseUrl}/api/books/search?title=script`);
    const data = await res.json();

    assert.equal(res.status, 200);
    assert.equal(data.books.length, 1);
    assert.equal(data.books[0].title, 'JavaScript moderne');

    const emptyRes = await fetch(`${baseUrl}/api/books/search?title=inexistant`);
    const emptyData = await emptyRes.json();

    assert.equal(emptyRes.status, 200);
    assert.deepEqual(emptyData.books, []);
  });

  it('renvoie 400 sur /search si le paramètre title est manquant ou vide', async () => {
    const missingRes = await fetch(`${baseUrl}/api/books/search`);
    const missingData = await missingRes.json();
    assert.equal(missingRes.status, 400);
    assert.equal(typeof missingData.error, 'string');

    const blankRes = await fetch(`${baseUrl}/api/books/search?title=%20%20`);
    const blankData = await blankRes.json();
    assert.equal(blankRes.status, 400);
    assert.equal(typeof blankData.error, 'string');
  });

  it('refuse l’ajout d’un livre avec champs invalides (400) mais accepte quantity à 0', async () => {
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${AUTH_TOKEN}`,
    };
    const invalidPayloads = [
      { title: '   ', author: 'Auteur', category: 'Info', year: 2024, quantity: 2 },
      { title: 'Titre', author: '', category: 'Info', year: 2024, quantity: 2 },
      { title: 'Titre', author: 'Auteur', category: '', year: 2024, quantity: 2 },
      { title: 'Titre', author: 'Auteur', category: 'Info', year: '2024', quantity: 2 },
      { title: 'Titre', author: 'Auteur', category: 'Info', year: 2024, quantity: -1 },
      { title: 'Titre', author: 'Auteur', category: 'Info', year: 2024, quantity: 1.5 },
    ];

    for (const payload of invalidPayloads) {
      const res = await fetch(`${baseUrl}/api/books`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      assert.equal(res.status, 400);
      assert.equal(typeof data.error, 'string');
    }

    const zeroQtyRes = await fetch(`${baseUrl}/api/books`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        title: 'Livre épuisé',
        author: 'Auteur',
        category: 'Info',
        year: 2024,
        quantity: 0,
      }),
    });
    assert.equal(zeroQtyRes.status, 201);
  });

  it('refuse la modification d’un livre avec champs invalides (400)', async () => {
    const res = await fetch(`${baseUrl}/api/books/1`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${AUTH_TOKEN}`,
      },
      body: JSON.stringify({
        title: '',
        author: 'Marijn Haverbeke',
        category: 'Informatique',
        year: 2024,
        quantity: -2,
      }),
    });
    const data = await res.json();

    assert.equal(res.status, 400);
    assert.equal(typeof data.error, 'string');

    const checkRes = await fetch(`${baseUrl}/api/books/1`);
    const checkData = await checkRes.json();
    assert.equal(checkData.book.title, 'JavaScript moderne');
  });
});
