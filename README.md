# ToitTN — Plateforme de location de logements en Tunisie

Plateforme complète pour chercher, publier et gérer des logements à louer, avec
trois fonctionnalités IA : estimation de prix, détection de fraude et
recommandations personnalisées.

> **Statut du projet** : backend entièrement testé avec une vraie base MySQL
> (auth, recherche géographique, IA, admin — voir section Tests). Frontend
> buildé avec succès (`npm run build` passe) et testé en intégration avec le
> backend (CORS, appels API confirmés), mais l'interface n'a pas encore été
> vérifiée visuellement dans un navigateur — c'est la prochaine étape logique
> avant une mise en production.

## Stack technique

| Couche      | Techno                                              |
|-------------|------------------------------------------------------|
| Frontend    | React 18 + Vite, React Router, Axios, Leaflet (carte OpenStreetMap, gratuit) |
| Backend     | Node.js + Express                                    |
| Base de données | MySQL 8 (avec calculs géospatiaux en SQL pur, formule de Haversine) |
| Auth        | JWT + bcrypt                                          |
| IA          | Heuristiques statistiques (voir section IA ci-dessous, pas de ML entraîné pour le MVP) |

## Structure du projet

```
rental-platform/
├── backend/
│   ├── database/
│   │   ├── schema.sql       # Schéma complet (9 tables)
│   │   └── seed.sql         # Données de test (villes tunisiennes)
│   ├── src/
│   │   ├── config/db.js     # Pool de connexion MySQL
│   │   ├── middleware/auth.js
│   │   ├── routes/          # 8 fichiers de routes REST
│   │   ├── utils/           # priceEstimator, fraudDetector, recommender
│   │   └── server.js
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── src/
    │   ├── api/client.js    # Client Axios avec JWT auto-attaché
    │   ├── context/AuthContext.jsx
    │   ├── components/      # Navbar, ListingCard, MapView, FilterBar
    │   ├── pages/            # 8 pages (Home, Login, Register, ListingDetail,
    │   │                       PublishListing, OwnerDashboard, AdminDashboard, Favorites)
    │   └── styles/global.css
    └── package.json
```

## Installation

### Prérequis
- Node.js 18+
- MySQL 8 (ou MariaDB 10.6+)

### 1. Base de données

```bash
# Important : toujours utiliser --default-character-set=utf8mb4,
# sinon les accents français seront corrompus (bug rencontré et corrigé
# pendant le développement — voir section "Pièges rencontrés")
mysql --default-character-set=utf8mb4 < backend/database/schema.sql
mysql --default-character-set=utf8mb4 < backend/database/seed.sql
```

Si votre utilisateur `root` MySQL utilise `auth_socket` (pas de mot de passe
possible), créez un utilisateur dédié :

```sql
CREATE USER 'appuser'@'localhost' IDENTIFIED WITH mysql_native_password BY 'votre_mot_de_passe';
GRANT ALL PRIVILEGES ON rental_platform.* TO 'appuser'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env
# Éditez .env : DB_USER, DB_PASSWORD, et générez un JWT_SECRET aléatoire :
#   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npm run dev
```

L'API démarre sur `http://localhost:4000`. Vérifiez avec :
```bash
curl http://localhost:4000/api/health
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

L'app démarre sur `http://localhost:5173`.

### Comptes de test (mot de passe pour tous : `password123`)

| Rôle       | Email                          |
|------------|----------------------------------|
| Admin      | admin@rentalapp.tn               |
| Propriétaire | sami.owner@example.com         |
| Propriétaire | amira.owner@example.com        |
| Locataire  | youssef.tenant@example.com       |

