-- ============================================================
-- Plateforme de location de logements — Schéma MySQL
-- ============================================================

CREATE DATABASE IF NOT EXISTS rental_platform
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE rental_platform;

-- ---------------------------------------------------------------
-- Utilisateurs (locataires, propriétaires, admins)
-- ---------------------------------------------------------------
CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(120)  NOT NULL,
  email         VARCHAR(160)  NOT NULL UNIQUE,
  password_hash VARCHAR(255)  NOT NULL,
  phone         VARCHAR(30),
  role          ENUM('tenant', 'owner', 'admin') NOT NULL DEFAULT 'tenant',
  is_banned     BOOLEAN       NOT NULL DEFAULT FALSE,
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- Statistiques régionales de prix (utilisées par l'estimateur IA)
-- ---------------------------------------------------------------
CREATE TABLE region_price_stats (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  region            VARCHAR(120) NOT NULL,
  city              VARCHAR(120) NOT NULL,
  avg_price_per_sqm DECIMAL(10,2) NOT NULL,
  sample_size       INT NOT NULL DEFAULT 0,
  updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_region_city (region, city)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- Annonces de logements
-- ---------------------------------------------------------------
CREATE TABLE listings (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  owner_id        INT NOT NULL,
  title           VARCHAR(180) NOT NULL,
  description     TEXT,
  type            ENUM('appartement', 'maison', 'studio', 'chambre') NOT NULL,
  price           DECIMAL(10,2) NOT NULL,
  rooms           TINYINT UNSIGNED NOT NULL DEFAULT 1,
  surface_sqm     DECIMAL(8,2),
  floor           TINYINT,
  amenities       JSON,                -- ex: ["wifi","parking","ascenseur","climatisation"]
  address         VARCHAR(255),
  city            VARCHAR(120) NOT NULL,
  region          VARCHAR(120) NOT NULL,     -- ex: "Tunis - Lac 2"
  latitude        DECIMAL(10,7) NOT NULL,
  longitude       DECIMAL(10,7) NOT NULL,
  status          ENUM('pending', 'approved', 'rejected', 'suspended') NOT NULL DEFAULT 'pending',
  fraud_score     DECIMAL(5,2) NOT NULL DEFAULT 0,   -- 0 = sain, 100 = très suspect
  is_flagged      BOOLEAN NOT NULL DEFAULT FALSE,
  views_count     INT UNSIGNED NOT NULL DEFAULT 0,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_listings_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_city_region (city, region),
  INDEX idx_lat_lng (latitude, longitude),
  INDEX idx_price (price),
  INDEX idx_status (status)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- Photos des annonces
-- ---------------------------------------------------------------
CREATE TABLE listing_photos (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  listing_id  INT NOT NULL,
  url         VARCHAR(500) NOT NULL,
  position    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_photos_listing FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- Favoris
-- ---------------------------------------------------------------
CREATE TABLE favorites (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  listing_id  INT NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_user_listing (user_id, listing_id),
  CONSTRAINT fk_fav_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_fav_listing FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- Demandes de visite
-- ---------------------------------------------------------------
CREATE TABLE visit_requests (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  listing_id      INT NOT NULL,
  tenant_id       INT NOT NULL,
  requested_date  DATE NOT NULL,
  message         VARCHAR(500),
  status          ENUM('pending', 'accepted', 'refused') NOT NULL DEFAULT 'pending',
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_visit_listing FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE,
  CONSTRAINT fk_visit_tenant FOREIGN KEY (tenant_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- Signalements d'annonces
-- ---------------------------------------------------------------
CREATE TABLE reports (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  listing_id    INT NOT NULL,
  reporter_id   INT NOT NULL,
  reason        VARCHAR(255) NOT NULL,
  details       TEXT,
  status        ENUM('pending', 'reviewed', 'dismissed') NOT NULL DEFAULT 'pending',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_report_listing FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE,
  CONSTRAINT fk_report_user FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------
CREATE TABLE notifications (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  type        VARCHAR(60) NOT NULL,      -- 'visit_request','visit_accepted','new_match', etc.
  content     VARCHAR(500) NOT NULL,
  link        VARCHAR(255),
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------
-- Historique de recherche (utilisé pour les recommandations)
-- ---------------------------------------------------------------
CREATE TABLE search_history (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NULL,
  city        VARCHAR(120),
  region      VARCHAR(120),
  min_price   DECIMAL(10,2),
  max_price   DECIMAL(10,2),
  rooms       TINYINT UNSIGNED,
  type        VARCHAR(30),
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_search_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;
