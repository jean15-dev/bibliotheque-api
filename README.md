# bibliotheque-api

API REST de gestion du catalogue d'une bibliothèque scolaire, développée avec Node.js, Express 5, JWT et `bcryptjs`. Elle stocke les utilisateurs et les livres dans des fichiers JSON persistants.

## Installation et configuration

Prérequis : Node.js 22 ou supérieur et npm.

1. Cloner le dépôt et installer les dépendances :

```bash
git clone git@github.com:jean15-dev/bibliotheque-api.git
cd bibliotheque-api
npm install
```

2. Créer le fichier `.env` à partir du modèle fourni :

```bash
cp .env.example .env
```

3. Générer une clé secrète aléatoire pour signer les jetons JWT, puis la copier dans `JWT_SECRET` :

```bash
node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"
```

Variables attendues dans `.env` :

- `PORT` : port d'écoute du serveur HTTP (`3555` dans `.env.example`, `3000` si la variable est absente).
- `JWT_SECRET` : clé secrète obligatoire pour signer et vérifier les jetons JWT.
- `JWT_EXPIRES_IN` : durée de validité d'un jeton (`1h` par défaut).

## Démarrer et vérifier le serveur

Lancer le serveur (exécute `node server.js`) :

```bash
npm start
```

Pour le développement, lancer le serveur avec redémarrage automatique à chaque modification de fichier (exécute `node --watch server.js`) :

```bash
npm run dev
```

Une fois le serveur démarré sur `http://localhost:3555`, vérifier qu'il répond avec une première requête :

```bash
curl http://localhost:3555/api/books
```

Réponse attendue lorsque `data/books.json` est vide :

```json
{"books":[]}
```

Les données enregistrées dans `data/users.json` et `data/books.json` restent conservées après un arrêt et un redémarrage du serveur.

## Routes de l'API

| Méthode | Route | Accès | Rôle |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Créer un compte avec mot de passe haché (`201`) |
| `POST` | `/api/auth/login` | Public | Authentifier un compte et renvoyer un jeton JWT (`200`) |
| `GET` | `/api/auth/profile` | JWT | Retourner le profil connecté sans le mot de passe (`200`) |
| `GET` | `/api/books` | Public | Lister les livres, avec filtre optionnel `?category=...` (`200`) |
| `GET` | `/api/books/search` | Public | Chercher par titre partiel via `?title=...` (`200`) |
| `GET` | `/api/books/:id` | Public | Afficher le détail d'un livre par identifiant (`200`) |
| `POST` | `/api/books` | JWT | Ajouter un livre au catalogue (`201`) |
| `PUT` | `/api/books/:id` | JWT | Remplacer les informations d'un livre existant (`200`) |
| `DELETE` | `/api/books/:id` | JWT | Supprimer un livre du catalogue (`200`) |

Les routes marquées `JWT` exigent l'en-tête HTTP `Authorization: Bearer <jeton_jwt>`.

### Documentation interactive et collection Postman

Une fois le serveur démarré, la documentation interactive (Swagger UI) et le contrat OpenAPI 3.1 sont accessibles à :

- `http://localhost:3555/api-docs` : interface interactive Swagger UI (schémas JSON, règles de validation, codes d'erreur et essais directs).
- `http://localhost:3555/openapi.json` : spécification OpenAPI 3.1 brute (source : [docs/openapi.json](docs/openapi.json)).

Une collection Postman prête à l'import est fournie dans [postman/bibliotheque-api.postman_collection.json](postman/bibliotheque-api.postman_collection.json) (format Collection v2.1, également synchronisée au format Postman Native Git dans `postman/collections/TP-Bibliotheque-API/`), avec des captures d'exécution dans `postman/screenshots/`.

## Lancer les tests automatisés

Lancer la suite de tests automatisés avec le module `node:test` (natif) :

```bash
npm test
```

Chaque suite crée automatiquement son propre dossier temporaire au démarrage puis le supprime à la fin : le dossier `data/` n'est jamais modifié.

## Structure et limites

![Architecture de bibliotheque-api : parcours d'une requête HTTP du client vers Express, contrôle JWT, routes /api/auth et /api/books, et stockage JSON](docs/architecture_bibliotheque_api.jpeg)

```text
bibliotheque-api/
├── data/
│   ├── books.json              # Catalogue des livres (initialisé à [])
│   └── users.json              # Comptes utilisateurs avec mots de passe hachés
├── docs/
│   ├── architecture_bibliotheque_api.jpeg  # Schéma d'architecture de l'API
│   └── openapi.json            # Spécification OpenAPI 3.1 (affichée par Swagger UI)
├── middleware/
│   ├── authMiddleware.js       # Protection des routes privées
│   └── errorMiddleware.js      # Gestionnaire centralisé des erreurs (400 / 500)
├── postman/
│   ├── bibliotheque-api.postman_collection.json  # Collection exportée (v2.1)
│   ├── collections/            # Synchronisation Postman Native Git (YAML)
│   └── screenshots/            # Captures des requêtes et erreurs Postman
├── routes/
│   ├── authRoutes.js           # Inscription, connexion et profil
│   └── bookRoutes.js           # Consultation, recherche, filtrage et écriture
├── scripts/
│   └── concurrency-demo.js     # Démonstration d'écritures simultanées sur JSON
├── test/
│   ├── auth.test.js            # Tests d'intégration de /api/auth
│   └── books.test.js           # Tests d'intégration de /api/books
├── utils/
│   └── fileUtils.js            # Lecture, écriture JSON asynchrone et nextId
├── app.js                      # Configuration de l'application Express (middlewares et routes)
├── server.js                   # Point d'entrée de l'application
├── .env.example                # Modèle de configuration
└── package.json                # Dépendances et scripts npm
```

### Limite connue du stockage sur fichiers JSON

Le stockage dans `data/books.json` et `data/users.json` convient à un usage mono-utilisateur, mais ne protège pas contre les écritures simultanées. Lors d'un essai avec 10 requêtes `POST /api/books` envoyées en parallèle, le serveur a renvoyé 10 réponses `201` mais attribué deux fois l'identifiant `1` et perdu silencieusement un livre à l'écriture. Un usage multi-utilisateurs demande une base de données relationnelle avec transactions.

Pour reproduire cet essai dans un dossier temporaire isolé :

```bash
node scripts/concurrency-demo.js
```

### Évolutions envisagées

- Ajouter la pagination sur la liste des livres (`GET /api/books?page=1&limit=5`).
- Introduire des rôles `admin` et `user` pour restreindre l'écriture aux administrateurs.
- Ajouter une route de statistiques (nombre de livres et quantité totale disponible).
- Enregistrer les opérations d'écriture dans un fichier `logs.txt`.
- Remplacer le stockage JSON par une base de données relationnelle.
