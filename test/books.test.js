const { describe, it, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

// Valeurs de test pour ne pas dépendre du fichier .env local
process.env.JWT_SECRET = 'test-secret-key-for-automated-suite-only';
process.env.JWT_EXPIRES_IN = '1h';

const createApp = require('../app');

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

describe('Livres (/api/books) — lecture publique', () => {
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
});
