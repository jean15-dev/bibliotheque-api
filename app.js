const path = require('node:path');
const express = require('express');
const createAuthRoutes = require('./routes/authRoutes');
const createBookRoutes = require('./routes/bookRoutes');
const errorMiddleware = require('./middleware/errorMiddleware');
const swaggerUi = require('swagger-ui-express');
const openApiSpec = require('./docs/openapi.json');


function createApp(options = {}) {
    const dataDir = options.dataDir || path.join(__dirname, 'data');
    const app = express();

    app.use(express.json());
    app.get('/openapi.json', (req, res) => res.json(openApiSpec));
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
    app.use('/api/auth',createAuthRoutes(dataDir));
    app.use('/api/books', createBookRoutes(dataDir));
    app.use((req, res) => {
        res.status(404).json({ error: 'Route introuvable' });
    });

    app.use(errorMiddleware);

    return app;
}

module.exports = createApp;