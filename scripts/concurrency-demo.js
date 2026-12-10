// Démontre la limite du stockage JSON lors d'écritures simultanées.
// Lance 10 requêtes POST /api/books en parallèle dans un dossier temporaire isolé.
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'demo-secret-concurrence';
process.env.JWT_EXPIRES_IN = '1h';

const createApp = require('../app');

async function main() {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bibliotheque-race-'));
    await fs.writeFile(path.join(tempDir, 'books.json'), '[]\n', 'utf8');

    const app = createApp({ dataDir: tempDir });
    const server = await new Promise((resolve) => {
        const s = app.listen(0, () => resolve(s));
    });

    try {
        const { port } = server.address();
        const baseUrl = `http://127.0.0.1:${port}`;
        const token = jwt.sign(
            { id: 1, email: 'test@ecole.org' },
            process.env.JWT_SECRET,
            { expiresIn: '1h' },
        );

        const requests = [];
        for (let i = 1; i <= 10; i += 1) {
            requests.push(
                fetch(`${baseUrl}/api/books`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        title: `Livre ${i}`,
                        author: 'Auteur test',
                        category: 'Informatique',
                        year: 2024,
                        quantity: 1,
                    }),
                }).then(async (res) => ({ status: res.status, body: await res.json() })),
            );
        }

        const responses = await Promise.all(requests);
        const created = responses.filter((r) => r.status === 201);
        const failed = responses.filter((r) => r.status !== 201);
        const returnedIds = created.map((r) => r.body.book.id);

        const finalText = await fs.readFile(path.join(tempDir, 'books.json'), 'utf8');
        let finalBooks = null;
        try {
            finalBooks = JSON.parse(finalText);
        } catch (err) {
            console.log('books.json corrompu (JSON invalide) :', err.message);
        }

        console.log('Requêtes envoyées en parallèle : 10');
        console.log(`Réponses 201 (succès annoncés) : ${created.length}`);
        console.log(`Réponses en erreur (ex. 500)   : ${failed.length}`);
        console.log(`IDs renvoyés par le serveur    : [${returnedIds.join(', ')}]`);
        if (Array.isArray(finalBooks)) {
            console.log(`Livres réellement sauvés       : ${finalBooks.length} sur ${created.length} annoncés`);
            console.log('Livres survivants              :', finalBooks.map((b) => `#${b.id} ${b.title}`));
        }
    } finally {
        await new Promise((resolve) => server.close(resolve));
        await fs.rm(tempDir, { recursive: true, force: true });
    }
}

main().catch((err) => {
    console.error('Erreur lors de la démonstration de concurrence :', err);
    process.exitCode = 1;
});
