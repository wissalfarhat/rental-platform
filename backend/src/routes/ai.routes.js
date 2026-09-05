const express = require('express');
const { body, validationResult } = require('express-validator');
const { estimatePrice } = require('../utils/priceEstimator');
const { computeFraudScore } = require('../utils/fraudDetector');
const { getRecommendations } = require('../utils/recommender');
const { requireAuth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

/**
 * POST /api/ai/estimate-price
 * Le propriétaire entre localisation, surface, chambres, étage, équipements
 * -> renvoie une fourchette de prix recommandée
 */
router.post(
  '/estimate-price',
  [
    body('city').notEmpty(),
    body('region').notEmpty(),
    body('surface_sqm').isFloat({ min: 1 }),
    body('rooms').isInt({ min: 0 }),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    try {
      const result = await estimatePrice(req.body);
      res.json(result);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erreur lors de l\'estimation du prix.' });
    }
  }
);

/**
 * POST /api/ai/check-fraud
 * Vérifie une annonce (avant ou après publication) et renvoie un score
 * de suspicion + les signaux détectés. Utile pour prévisualiser avant
 * publication ("votre annonce pourrait être flaguée, voici pourquoi").
 */
router.post('/check-fraud', async (req, res) => {
  try {
    const result = await computeFraudScore(req.body);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la vérification anti-fraude.' });
  }
});

/**
 * GET /api/ai/recommendations
 * "Vous pourriez aimer ces logements" — basé sur historique + favoris,
 * avec fallback popularité si aucun historique (cold start).
 */
router.get('/recommendations', optionalAuth, async (req, res) => {
  try {
    if (!req.user) {
      // Utilisateur anonyme : recommandations génériques par popularité
      const result = await getRecommendations(null, { limit: Number(req.query.limit) || 5 });
      return res.json(result);
    }
    const result = await getRecommendations(req.user.id, { limit: Number(req.query.limit) || 5 });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du calcul des recommandations.' });
  }
});

module.exports = router;
