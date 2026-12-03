require('dotenv').config();
const createApp = require('./app');

if (!process.env.JWT_SECRET) {
    console.error('Erreur de configuration : JWT_SECRET est manquant dans .env');
    process.exit(1);
}

const port = Number(process.env.PORT) || 3000;
const app = createApp();

app.listen(port, (error) => {
    if (error) {
        console.error('Impossible de démarrer le serveur :', error);
        process.exit(1);
    }
    console.log(`Serveur démarré sur http://localhost:${port}`);
});