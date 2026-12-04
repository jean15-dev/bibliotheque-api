const express = require('express');
const {readJsonFile} = require('../utils/fileUtils');

const BOOKS_FILE = 'books.json';

function parseBookId(rawId){
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
        return null;
    }
    return id;
}


function createBookRoutes(dataDir){
    const router = express.Router();

    router.get('/', async (req, res) => {
        const books = await readJsonFile(dataDir, BOOKS_FILE);
        return res.status(200).json({books});
    })


    router.get('/:id', async (req, res) => {
        const id = parseBookId(req.params.id);
        if(id === null){
            return res.status(400).json({ error: 'Identifiant de livre invalide'});
        }

        const books = await readJsonFile(dataDir, BOOKS_FILE);
        const book = books.find((item) => item.id === id);

        if(!book){
            return res.status(404).json({ error: 'Livre introuvable'});
        }

        return res.status(200).json({book});
    })

    return router;
}

module.exports = createBookRoutes;