const express = require('express');
const {readJsonFile, writeJsonFile, nextId} = require('../utils/fileUtils');
const authMiddleware = require('../middleware/authMiddleware');
const BOOKS_FILE = 'books.json';

function parseBookId(rawId) {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
        return null;
    }
    return id;
}


function createBookRoutes(dataDir) {
    const router = express.Router();

    router.get('/', async (req, res) => {
        const books = await readJsonFile(dataDir, BOOKS_FILE);
        return res.status(200).json({books});
    });


    router.get('/:id', async (req, res) => {
        const id = parseBookId(req.params.id);
        if (id === null) {
            return res.status(400).json({ error: 'Identifiant de livre invalide'});
        }

        const books = await readJsonFile(dataDir, BOOKS_FILE);
        const book = books.find((item) => item.id === id);

        if (!book) {
            return res.status(404).json({ error: 'Livre introuvable'});
        }

        return res.status(200).json({book});
    });

    router.post('/', authMiddleware, async (req, res) => {
        const {title, author, category, year, quantity} = req.body || {};
        const books = await readJsonFile(dataDir, BOOKS_FILE);

        const newBook = {
            id: nextId(books),
            title,
            author,
            category,
            year,
            quantity,
        };
        books.push(newBook);
        await writeJsonFile(dataDir, BOOKS_FILE, books);

        return res.status(201).json({
            message: 'Livre ajouté avec succès',
            book: newBook,
        });
    });


    router.put('/:id', authMiddleware, async (req, res) => {
        const id = parseBookId(req.params.id);

        if (id === null) {
            return res.status(400).json({ error: 'Identifiant de livre invalide'});
        }

        const books = await readJsonFile(dataDir, BOOKS_FILE);
        const index = books.findIndex((item) => item.id === id);

        if (index === -1) {
            return res.status(404).json({ error: 'Livre introuvable'});
        }

        const {title, author, category, year, quantity} = req.body || {};
        const updatedBook = {
            id,
            title,
            author,
            category,
            year,
            quantity,
        };
        books[index] = updatedBook;
        await writeJsonFile(dataDir, BOOKS_FILE, books);

        return res.status(200).json({
            message: 'Livre mis à jour avec succès',
            book: updatedBook,
        });

    });


    router.delete('/:id',authMiddleware, async (req, res) => {
        const id = parseBookId(req.params.id);
        if (id === null) {
            return res.status(400).json({ error: 'Identifiant de livre invalide'});
        }

        const books = await readJsonFile(dataDir, BOOKS_FILE);
        const index = books.findIndex((item) => item.id === id);

        if (index === -1) {
            return res.status(404).json({ error: 'Livre introuvable'});
        }

        books.splice(index, 1);
        await writeJsonFile(dataDir, BOOKS_FILE, books);

        return res.status(200).json({ message: 'Livre supprimé avec succès'});
    });

    return router;
}

module.exports = createBookRoutes;