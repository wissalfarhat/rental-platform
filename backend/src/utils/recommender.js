const pool = require('../config/db');

/**
 * RECOMMANDATION — Similarité de contenu (content-based)
 * ---------------------------------------------------------------
 * Pourquoi pas du collaborative filtering ? Cette technique a besoin
 * de nombreux utilisateurs actifs pour détecter des motifs ("les gens
 * qui ont aimé X ont aussi aimé Y"). Au lancement (cold start), on n'a
 * ni assez d'utilisateurs ni assez d'historique. La similarité de
 * contenu, elle, fonctionne dès la première recherche : elle compare
 * les caractéristiques des logements entre eux (ville, prix, chambres,
 * type), sans avoir besoin d'historique collectif.
 *
 * Quand la plateforme aura une vraie base d'utilisateurs actifs,
 * on peut ajouter du collaborative filtering en complément (hybrid).
 */

async function getRecommendations(userId, { limit = 5 } = {}) {
  // Utilisateur anonyme : pas de profil possible, on passe directement au cold start
  if (!userId) {
    const [popular] = await pool.query(
      `SELECT * FROM listings WHERE status = 'approved'
       ORDER BY views_count DESC, created_at DESC LIMIT ?`,
      [limit]
    );
    return { recommendations: popular, based_on: 'popularité (utilisateur non connecté)' };
  }

  // 1. Construire un "profil" à partir des dernières recherches et favoris
  const [searches] = await pool.query(
    `SELECT city, region, min_price, max_price, rooms, type
     FROM search_history WHERE user_id = ?
     ORDER BY created_at DESC LIMIT 5`,
    [userId]
  );

  const [favorites] = await pool.query(
    `SELECT l.city, l.region, l.price, l.rooms, l.type
     FROM favorites f JOIN listings l ON l.id = f.listing_id
     WHERE f.user_id = ?`,
    [userId]
  );

  const signals = [...searches, ...favorites];

  if (signals.length === 0) {
    // Cold start absolu : renvoyer les annonces les plus populaires/récentes approuvées
    const [popular] = await pool.query(
      `SELECT * FROM listings WHERE status = 'approved'
       ORDER BY views_count DESC, created_at DESC LIMIT ?`,
      [limit]
    );
    return { recommendations: popular, based_on: 'popularité (aucun historique utilisateur)' };
  }

  // 2. Calculer un profil moyen simple
  const avgPrice =
    signals.reduce((sum, s) => sum + (Number(s.price) || Number(s.max_price) || Number(s.min_price) || 0), 0) /
    signals.length;
  const preferredCities = [...new Set(signals.map((s) => s.city).filter(Boolean))];
  const preferredRooms = Math.round(
    signals.reduce((sum, s) => sum + (Number(s.rooms) || 0), 0) / signals.length
  );

  // 3. Scorer les annonces disponibles par proximité au profil
  const [candidates] = await pool.query(
    `SELECT * FROM listings WHERE status = 'approved'
     ${preferredCities.length ? 'AND city IN (?)' : ''}
     LIMIT 100`,
    preferredCities.length ? [preferredCities] : []
  );

  const scored = candidates
    .map((listing) => {
      let score = 0;
      if (avgPrice > 0) {
        const priceDiff = Math.abs(listing.price - avgPrice) / avgPrice;
        score += Math.max(0, 1 - priceDiff); // proche du budget habituel = mieux
      }
      if (preferredRooms > 0) {
        score += listing.rooms === preferredRooms ? 0.5 : 0;
      }
      if (preferredCities.includes(listing.city)) score += 0.5;
      return { listing, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.listing);

  return { recommendations: scored, based_on: 'historique de recherche et favoris' };
}

module.exports = { getRecommendations };
