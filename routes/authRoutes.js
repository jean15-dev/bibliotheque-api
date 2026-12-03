const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const {readJsonFile, writeJsonFile, nextId}= require('../utils/fileUtils');
const authMiddleware = require("../middleware/authMiddleware");

const USERS_FILE = 'users.json';
const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeUser(user){
    return{
        id : user.id,
        fullName : user.fullName,
        email : user.email,
    }
}


function createAuthRoutes(dataDir){
    const router = express.Router();

    router.post('/register', async (req, res) => {
        const {fullName, email, password} = req.body || {};

        if (typeof fullName !== 'string' || !fullName.trim()) {
            return res.status(400).json({ error: 'le nom complet est obligatoire'});
        }

        if(typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())){
            return res.status(400).json({ error:'Adresse e-mail invalide'});
        }

        if(typeof password !== 'string' || password.length < 6){
            return res.status(400).json({ error :'Le mot de passe est obligatoire(au moins 6 caractères)'});
        }

        const normalizedEmail = email.trim().toLowerCase();
        const users = await readJsonFile(dataDir, USERS_FILE);

        const existingUser = users.find((user) => user.email === normalizedEmail);
        if(existingUser){
            return res.status(409).json({ error: 'Cette adresse e-mail est déjà utilisée'});
        }

        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

        const newUser = {
            id : nextId(users),
            fullName: fullName.trim(),
            email: normalizedEmail,
            password: hashedPassword,
        };
        users.push(newUser);
        await writeJsonFile(dataDir, USERS_FILE, users);

        return res.status(201).json({
            message : 'Compte créé avec succès',
            user: sanitizeUser(newUser),
        });
    })



    router.post('/login', async (req, res) => {
        const {email, password} = req.body || {};

        if (typeof email !== 'string' || !email.trim()) {
            return res.status(400).json({ error: 'Adresse e-mail manquante ou invalide' });
        }
        if (typeof password !== 'string' || !password) {
            return res.status(400).json({ error: 'Mot de passe manquant ou invalide' });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const users = await readJsonFile(dataDir, USERS_FILE);
        const user = users.find((u) => u.email === normalizedEmail);

        if(!user){
            return res.status(401).json({ error:'Identifiants invalides'});
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if(!isPasswordValid){
            return res.status(401).json({ error:'Identifiants invalides'});
        }

        const token = jwt.sign(
            { id : user.id, email : user.email },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '1h'}
        );

        return res.status(200).json({
            message : 'Connexion réussie !',
            token,
            user: sanitizeUser(user),
        });
    })

    router.get('/profile', authMiddleware, async (req, res) => {
        const users = await readJsonFile(dataDir, USERS_FILE);
        const user = users.find((u) => u.id === req.user.id);

        if(!user){
            return res.status(404).json({ error:'Utilisateur introuvable'});
        }
        return res.status(200).json({user: sanitizeUser(user)});
    });

    return router;
}
module.exports = createAuthRoutes;