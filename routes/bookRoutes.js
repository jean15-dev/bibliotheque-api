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

function validateBookPayload(body){
    const {title, author, category, year, quantity} = body || {};
    const currentYear = new Date().getFullYear();

    if (typeof title !== 'string' || !title.trim()) {
        return { error: 'Le titre est obligatoire'};
    }
    if (typeof author !== 'string' || !author.trim()) {
        return { error: 'L’auteur est obligatoire' };
    }
    if (typeof category !== 'string' || !category.trim()) {
        return { error: 'La catégorie est obligatoire' };
    }
    if (!Number.isInteger(year) || year < 1000 || year > currentYear){
        return { error: 'l\'année de publication est invalide' };
    }
    if (!Number.isInteger(quantity) || quantity < 0) {
        return { error: 'La quantité doit être un entier positif ou nul' };
    }

    return {
        value : {
            title : title.trim(),
            author : author.trim(),
            category: category.trim(),
            year,
            quantity,
        },
    };

}


function createBookRoutes(dataDir) {
    const router = express.Router();

    router.get('/', async (req, res) => {
        const books = await readJsonFile(dataDir, BOOKS_FILE);
        const {category} = req.query;

        if(typeof category === 'string' && category.trim()){
            const target = category.trim().toLowerCase();
            const filtered = books.filter((book) => book.category.toLowerCase() === target);

            return res.status(200).json({books: filtered});

        }

        return res.status(200).json({books});
    });


    router.get('/search', async (req, res) => {
        const {title} = req.query;

        if(typeof title !== 'string' || !title.trim()){
            return res.status(400).json({error: 'Le paramètre title est obligatoire'});
        }

        const keyword = title.trim().toLowerCase();
        const books = await readJsonFile(dataDir, BOOKS_FILE);
        const matches = books.filter((book) => book.title.toLowerCase().includes(keyword));

        return res.status(200).json({books: matches});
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
        const { error, value } = validateBookPayload(req.body);
        if (error) {
            return res.status(400).json({ error });
        }

        const books = await readJsonFile(dataDir, BOOKS_FILE);
        const newBook = {id : nextId(books), ...value};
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

        const { error, value } = validateBookPayload(req.body);
        if (error) {
            return res.status(400).json({ error });
        }

        const books = await readJsonFile(dataDir, BOOKS_FILE);
        const index = books.findIndex((item) => item.id === id);

        if (index === -1) {
            return res.status(404).json({ error: 'Livre introuvable'});
        }

        const updatedBook = {id, ...value};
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