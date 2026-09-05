const pool = require('../config/db');

/**
 * ESTIMATEUR DE PRIX — Phase 1 (heuristique statistique)
 * ---------------------------------------------------------------
 * Approche : prix_estimé = prix_moyen_au_m²(région) × surface × facteurs d'ajustement
 *
 * C'est un choix DÉLIBÉRÉ pour le MVP : sans données réelles de location
 * en volume, un vrai modèle scikit-learn (régression) ferait de
 * l'overfitting sur un dataset jouet et donnerait de fausses promesses
 * de précision. Cette approche par règles :
 *   - est transparente et explicable (bon point en entretien),
 *   - s'améliore automatiquement quand region_price_stats est mis à jour,
 *   - sert de baseline pour comparer un futur modèle ML (phase 2).
 *
 * MIGRATION PHASE 2 (ML réel) :
 *   1. Exporter listings (status='approved') + leur prix réel en CSV
 *   2. Entraîner une régression (scikit-learn: RandomForestRegressor ou
 *      GradientBoosting) sur [région, surface, chambres, étage, équipements]
 *   3. Exposer le modèle via une petite API Python (FastAPI/Flask)
 *      ou le réentraîner et exporter en ONNX pour l'appeler depuis Node.
 *   4. Remplacer l'appel à estimatePrice() ci-dessous par un appel HTTP
 *      à ce service, en gardant la même signature de retour.
 */

const FLOOR_ADJUSTMENT = {
  0: -0.03,   // rez-de-chaussée légèrement moins demandé
  default: 0.01, // léger bonus par étage (vue, luminosité), plafonné
};

const AMENITY_BONUS = {
  wifi: 0.02,
  parking: 0.05,
  ascenseur: 0.03,
  climatisation: 0.04,
  chauffage: 0.02,
  jardin: 0.06,
  garage: 0.05,
  piscine: 0.08,
};

async function getRegionStats(city, region) {
  const [rows] = await pool.query(
    `SELECT avg_price_per_sqm, sample_size FROM region_price_stats
     WHERE city = ? AND region = ? LIMIT 1`,
    [city, region]
  );
  if (rows.length > 0) return rows[0];

  // Fallback : moyenne de la ville entière si le quartier précis est inconnu
  const [cityRows] = await pool.query(
    `SELECT AVG(avg_price_per_sqm) AS avg_price_per_sqm, SUM(sample_size) AS sample_size
     FROM region_price_stats WHERE city = ?`,
    [city]
  );
  if (cityRows.length > 0 && cityRows[0].avg_price_per_sqm) return cityRows[0];

  // Dernier recours : moyenne nationale toutes régions confondues
  const [nationalRows] = await pool.query(
    `SELECT AVG(avg_price_per_sqm) AS avg_price_per_sqm, SUM(sample_size) AS sample_size
     FROM region_price_stats`
  );
  return nationalRows[0] || { avg_price_per_sqm: 10, sample_size: 0 };
}

/**
 * @param {Object} params
 * @param {string} params.city
 * @param {string} params.region
 * @param {number} params.surface_sqm
 * @param {number} params.rooms
 * @param {number} params.floor
 * @param {string[]} params.amenities
 * @returns {Object} { estimated_min, estimated_max, estimated_mid, confidence, basis }
 */
async function estimatePrice({ city, region, surface_sqm, rooms, floor, amenities = [] }) {
  const stats = await getRegionStats(city, region);
  const basePricePerSqm = Number(stats.avg_price_per_sqm) || 10;

  let base = basePricePerSqm * (Number(surface_sqm) || 1);

  // Ajustement chambres : au-delà de 2 chambres, chaque chambre ajoute une
  // petite prime de fonctionnalité (colocation, famille) indépendamment du m²
  if (rooms > 2) {
    base *= 1 + (rooms - 2) * 0.03;
  }

  // Ajustement étage
  const floorAdj = floor === 0 ? FLOOR_ADJUSTMENT[0] : Math.min((floor || 0) * FLOOR_ADJUSTMENT.default, 0.08);
  base *= 1 + floorAdj;

  // Ajustement équipements
  let amenityAdj = 0;
  for (const a of amenities) {
    amenityAdj += AMENITY_BONUS[a.toLowerCase()] || 0;
  }
  base *= 1 + Math.min(amenityAdj, 0.25); // plafonné à +25% pour rester réaliste

  // Fourchette de +/- 8% autour de l'estimation centrale
  const mid = Math.round(base);
  const min = Math.round(base * 0.92);
  const max = Math.round(base * 1.08);

  // Niveau de confiance basé sur la taille de l'échantillon régional
  let confidence = 'faible';
  if (stats.sample_size >= 50) confidence = 'élevée';
  else if (stats.sample_size >= 15) confidence = 'moyenne';

  return {
    estimated_min: min,
    estimated_max: max,
    estimated_mid: mid,
    confidence,
    basis: {
      avg_price_per_sqm_region: basePricePerSqm,
      sample_size: stats.sample_size,
      method: 'heuristic_v1',
    },
  };
}

module.exports = { estimatePrice, getRegionStats };
