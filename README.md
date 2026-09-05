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

## Fonctionnalités

### Utilisateur (locataire)
- Recherche par ville, budget, chambres, type de logement
- Recherche géographique par rayon (carte interactive Leaflet)
- Favoris, demande de visite, signalement d'annonce
- Notifications (acceptation/refus de visite)

### Propriétaire
- Publication d'annonce avec estimation de prix IA en temps réel
- Gestion des annonces (modifier/supprimer)
- Vue des demandes de visite reçues, acceptation/refus
- Compteur de vues par annonce

### Admin
- Dashboard avec statistiques (annonces/mois, logements/région, prix moyen/région)
- Validation/rejet des annonces en attente
- Gestion des signalements
- Gestion des utilisateurs (bannissement)

## Les 3 fonctionnalités IA — approche et limites assumées

Ce projet utilise volontairement des **heuristiques statistiques transparentes**
plutôt que des modèles de machine learning entraînés, pour une raison simple :
sans dataset réel de locations tunisiennes en volume, un modèle scikit-learn
ferait de l'overfitting sur des données jouets et donnerait une fausse
impression de précision. C'est un choix technique assumé, pas un raccourci —
et c'est un bon sujet à expliquer en entretien.

### 1. Estimation de prix (`backend/src/utils/priceEstimator.js`)
Formule : `prix_moyen_au_m²(région) × surface × ajustements (chambres, étage, équipements)`.
Le niveau de confiance dépend de la taille de l'échantillon régional
(`region_price_stats.sample_size`).

**Migration vers un vrai ML** : une fois quelques centaines d'annonces réelles
accumulées, exporter en CSV et entraîner un `RandomForestRegressor`
(scikit-learn) sur [région, surface, chambres, étage, équipements] → prix réel.

### 2. Détection de fraude (`backend/src/utils/fraudDetector.js`)
Système de scoring par règles pondérées (0 à 100) : prix anormalement bas/haut
par rapport à la région, description trop courte, absence de photos, volume
suspect de publications récentes par le même propriétaire.

**Migration vers un vrai ML** : une fois que l'admin aura traité des centaines
de signalements (`reports.status = 'reviewed'`), ces décisions humaines
deviennent un dataset labellisé pour un classifieur (régression logistique ou
gradient boosting) qui viendrait compléter les règles, pas les remplacer.

### 3. Recommandations (`backend/src/utils/recommender.js`)
Similarité de contenu (pas de collaborative filtering) : compare les
caractéristiques des logements (ville, prix, chambres) au profil de recherche
de l'utilisateur. Choix délibéré pour éviter le problème du "cold start" —
le collaborative filtering a besoin de nombreux utilisateurs actifs pour être
utile, ce qu'une plateforme qui démarre n'a pas.

## Tests effectués

Le backend a été testé avec une vraie instance MySQL et de vrais appels HTTP
(pas seulement relu) :
- ✅ Inscription/connexion JWT, rôles (tenant/owner/admin)
- ✅ Recherche par filtres + recherche géographique (Haversine SQL vérifiée avec coordonnées réelles)
- ✅ Publication d'annonce → calcul automatique du score de fraude
- ✅ Estimation de prix avec vraies statistiques régionales
- ✅ Flow complet : publication → validation admin → favori → demande de visite → acceptation → notification
- ✅ Dashboard admin (stats, validation, signalements)
- ✅ Encodage UTF-8 des accents français (bug trouvé et corrigé)

Le frontend a été buildé avec succès (`npm run build`) et testé en intégration
CORS avec le backend, mais **n'a pas été vérifié visuellement dans un
navigateur**. Avant mise en production, testez manuellement chaque page.

## Pièges rencontrés pendant le développement (pour éviter de les reproduire)

1. **Index SPATIAL MySQL** : ne peut être créé que sur une vraie colonne
   `GEOMETRY`, pas sur un entier. On utilise donc un index classique sur
   `(latitude, longitude)` et la formule de Haversine en SQL pur pour les
   calculs de distance.
2. **Encodage UTF-8** : toujours charger les fichiers `.sql` avec
   `mysql --default-character-set=utf8mb4`, sinon les accents (é, à, ç) sont
   corrompus silencieusement.
3. **root MySQL avec `auth_socket`** : sur Ubuntu, l'utilisateur `root` MySQL
   n'accepte souvent pas l'authentification par mot de passe. Créez un
   utilisateur applicatif dédié (voir section Installation).
4. **Annonce invisible après publication** : c'est normal, pas un bug. Une
   nouvelle annonce a le statut `pending` et n'apparaît dans la recherche
   publique qu'après validation par un admin (dashboard admin → onglet
   Annonces → Valider).
5. **Spécificité CSS** : un sélecteur groupé comme `.a, .b { background: none }`
   applique la déclaration aux deux sélecteurs avec leur propre spécificité.
   Un bug de ce type a fait qu'un bouton dégradé (`.navbar-cta`) se faisait
   écraser par une règle plus spécifique (`.navbar-links a`) qui réinitialisait
   le fond. Corrigé en séparant les règles au lieu de les grouper.

## Prochaines étapes suggérées

- Upload de fichiers réel pour les photos (actuellement : URLs seulement)
- Notifications en temps réel (WebSocket/Server-Sent Events) plutôt que polling
- Tests automatisés (Jest pour le backend, Vitest pour le frontend)
- Vérification visuelle et ajustements UI dans un vrai navigateur
- Déploiement (backend sur Railway/Render, frontend sur Vercel/Netlify, DB sur PlanetScale ou RDS)
