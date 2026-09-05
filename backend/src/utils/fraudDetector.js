const pool = require('../config/db');
const { getRegionStats } = require('./priceEstimator');

/**
 * DÉTECTION DE FRAUDE — Système de scoring par règles (rule-based)
 * ---------------------------------------------------------------
 * Renvoie un score de 0 (sain) à 100 (très suspect) et la liste des
 * signaux déclenchés. Choix assumé : un système de règles pondérées
 * est plus fiable qu'un modèle ML entraîné sur peu d'exemples de
 * fraude réels (classes très déséquilibrées, risque de surapprentissage).
 *
 * MIGRATION FUTURE : une fois que des centaines de signalements auront
 * été traités par l'admin (reports.status = 'reviewed'), ces décisions
 * humaines deviennent un dataset labellisé exploitable pour entraîner
 * un vrai classifieur (ex: régression logistique ou gradient boosting)
 * qui viendrait compléter, pas remplacer, ces règles explicables.
 */

const THRESHOLDS = {
  PRICE_TOO_LOW_RATIO: 0.55,   // prix < 55% du prix estimé région -> suspect
  PRICE_TOO_HIGH_RATIO: 2.5,   // prix > 250% -> suspect aussi (arnaque à la caution)
  MIN_DESCRIPTION_LENGTH: 40,
};

async function computeFraudScore(listing) {
  const signals = [];
  let score = 0;

  const stats = await getRegionStats(listing.city, listing.region);
  const expectedPrice = (Number(stats.avg_price_per_sqm) || 10) * (Number(listing.surface_sqm) || listing.price / 10);

  if (expectedPrice > 0) {
    const ratio = listing.price / expectedPrice;
    if (ratio < THRESHOLDS.PRICE_TOO_LOW_RATIO) {
      score += 40;
      signals.push(`Prix anormalement bas pour la zone (${Math.round(ratio * 100)}% du prix attendu).`);
    } else if (ratio > THRESHOLDS.PRICE_TOO_HIGH_RATIO) {
      score += 15;
      signals.push('Prix très supérieur à la moyenne de la zone.');
    }
  }

  if (!listing.description || listing.description.trim().length < THRESHOLDS.MIN_DESCRIPTION_LENGTH) {
    score += 15;
    signals.push('Description trop courte ou absente.');
  }

  const photoCount = listing.photo_count ?? 0;
  if (photoCount === 0) {
    score += 20;
    signals.push('Aucune photo fournie.');
  }

  // Incohérence surface / prix par m² extrême
  if (listing.surface_sqm && listing.surface_sqm > 0) {
    const pricePerSqm = listing.price / listing.surface_sqm;
    if (pricePerSqm < 1) {
      score += 15;
      signals.push('Prix au m² incohérent (trop faible).');
    }
  }

  // Même propriétaire avec beaucoup d'annonces très bon marché récemment
  const [[recentCheap]] = await pool.query(
    `SELECT COUNT(*) AS cnt FROM listings
     WHERE owner_id = ? AND created_at > (NOW() - INTERVAL 7 DAY)`,
    [listing.owner_id]
  );
  if (recentCheap.cnt >= 5) {
    score += 10;
    signals.push('Volume inhabituel de publications récentes par ce propriétaire.');
  }

  score = Math.min(score, 100);

  return {
    fraud_score: score,
    is_flagged: score >= 50,
    signals,
  };
}

module.exports = { computeFraudScore };
