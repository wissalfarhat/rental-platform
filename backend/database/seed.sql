USE rental_platform;

-- Mot de passe en clair pour tous : "password123" (déjà hashé en bcrypt ici)
-- Hash généré avec bcrypt, 10 rounds
INSERT INTO users (name, email, password_hash, phone, role) VALUES
('Admin Principal', 'admin@rentalapp.tn', '$2b$10$//79WxkuuvX6gUoC0poBMOgI10sUUCi.lFBlzSIcTVX6MN8WBcMWC', '+21620000000', 'admin'),
('Sami Ben Youssef', 'sami.owner@example.com', '$2b$10$//79WxkuuvX6gUoC0poBMOgI10sUUCi.lFBlzSIcTVX6MN8WBcMWC', '+21622111222', 'owner'),
('Amira Trabelsi', 'amira.owner@example.com', '$2b$10$//79WxkuuvX6gUoC0poBMOgI10sUUCi.lFBlzSIcTVX6MN8WBcMWC', '+21698333444', 'owner'),
('Youssef Kammoun', 'youssef.tenant@example.com', '$2b$10$//79WxkuuvX6gUoC0poBMOgI10sUUCi.lFBlzSIcTVX6MN8WBcMWC', '+21655666777', 'tenant');

-- Statistiques régionales (moyenne DT / m²) — à alimenter réellement via scraping ou données propres
INSERT INTO region_price_stats (region, city, avg_price_per_sqm, sample_size) VALUES
('Lac 2', 'Tunis', 14.50, 120),
('Lac 1', 'Tunis', 15.20, 95),
('Menzah', 'Tunis', 11.80, 80),
('Marsa', 'Tunis', 12.30, 60),
('Ariana Centre', 'Ariana', 9.50, 70),
('Sokra', 'Ariana', 8.90, 55),
('Sousse Centre', 'Sousse', 7.60, 40),
('Sfax Centre', 'Sfax', 6.80, 35);

INSERT INTO listings
  (owner_id, title, description, type, price, rooms, surface_sqm, floor, amenities, address, city, region, latitude, longitude, status)
VALUES
(2, 'Bel appartement S+2 vue mer', 'Appartement lumineux avec balcon, proche des commerces et transports.', 'appartement', 950.00, 2, 75, 3,
  JSON_ARRAY('wifi','parking','climatisation','ascenseur'), 'Rue du Lac Windermere', 'Tunis', 'Lac 2', 36.8365, 10.2411, 'approved'),
(2, 'Studio moderne meublé', 'Idéal étudiant ou jeune actif, proche université.', 'studio', 550.00, 1, 35, 1,
  JSON_ARRAY('wifi','climatisation'), 'Avenue Habib Bourguiba', 'Ariana', 'Sokra', 36.8625, 10.1956, 'approved'),
(3, 'Maison familiale avec jardin', 'Grande maison calme, quartier résidentiel, garage inclus.', 'maison', 1800.00, 4, 180, 0,
  JSON_ARRAY('jardin','garage','climatisation','chauffage'), 'Rue des Oliviers', 'Tunis', 'Marsa', 36.8781, 10.3247, 'approved'),
(3, 'Appartement S+1 pas cher', 'Annonce à vérifier - prix anormalement bas pour la zone.', 'appartement', 200.00, 1, 60, 2,
  JSON_ARRAY(), 'Zone Lac 2', 'Tunis', 'Lac 2', 36.8390, 10.2450, 'pending');

-- Photos de démonstration via picsum.photos (URLs stables, pas besoin de clé API).
-- En production, remplacez par de vraies photos hébergées (S3, Cloudinary, etc.)
INSERT INTO listing_photos (listing_id, url, position) VALUES
(1, 'https://picsum.photos/seed/toittn-lac2/900/675', 0),
(2, 'https://picsum.photos/seed/toittn-studio/900/675', 0),
(3, 'https://picsum.photos/seed/toittn-maison/900/675', 0);
