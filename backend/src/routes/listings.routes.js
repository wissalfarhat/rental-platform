const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/db');
const { requireAuth, requireRole, optionalAuth } = require('../middleware/auth');
const { computeFraudScore } = require('../utils/fraudDetector');

const router = express.Router();

/**
 * GET /api/listings
 * Recherche publique avec filtres : city, region, minPrice, maxPrice,
 * rooms, type, lat/lng/radiusKm (pour recherche par carte).
 * Enregistre aussi la recherche pour alimenter les recommandations.
 */
router.get('/', optionalAuth, async (req, res) => {
  const {
    city, region, minPrice, maxPrice, rooms, type,
    lat, lng, radiusKm = 5,
    page = 1, limit = 20,
  } = req.query;

  const conditions = [`status = 'approved'`];
  const params = [];

  if (city) { conditions.push('city = ?'); params.push(city); }
  if (region) { conditions.push('region = ?'); params.push(region); }
  if (minPrice) { conditions.push('price >= ?'); params.push(Number(minPrice)); }
  if (maxPrice) { conditions.push('price <= ?'); params.push(Number(maxPrice)); }
  if (rooms) { conditions.push('rooms >= ?'); params.push(Number(rooms)); }
  if (type) { conditions.push('type = ?'); params.push(type); }

  let distanceSelect = '';
  if (lat && lng) {
    // Formule de Haversine directement en SQL (rayon terrestre ~6371 km)
    distanceSelect = `,
      (6371 * ACOS(
        COS(RADIANS(?)) * COS(RADIANS(latitude)) * COS(RADIANS(longitude) - RADIANS(?))
        + SIN(RADIANS(?)) * SIN(RADIANS(latitude))
      )) AS distance_km`;
    params.unshift(Number(lat), Number(lng), Number(lat));
    conditions.push(`
      (6371 * ACOS(
        COS(RADIANS(?)) * COS(RADIANS(latitude)) * COS(RADIANS(longitude) - RADIANS(?))
        + SIN(RADIANS(?)) * SIN(RADIANS(latitude))
      )) <= ?`);
    params.push(Number(lat), Number(lng), Number(lat), Number(radiusKm));
  }

  const offset = (Number(page) - 1) * Number(limit);
  const query = `
    SELECT l.*, 
      (SELECT url FROM listing_photos WHERE listing_id = l.id ORDER BY position LIMIT 1) AS cover_photo
      ${distanceSelect}
    FROM listings l
    WHERE ${conditions.join(' AND ')}
    ORDER BY ${lat && lng ? 'distance_km ASC' : 'created_at DESC'}
    LIMIT ? OFFSET ?
  `;
  params.push(Number(limit), offset);

  try {
    const [rows] = await pool.query(query, params);

    // Log de la recherche (anonyme ou lié à l'utilisateur) pour les recommandations
    await pool.query(
      `INSERT INTO search_history (user_id, city, region, min_price, max_price, rooms, type)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [req.user?.id || null, city || null, region || null, minPrice || null, maxPrice || null, rooms || null, type || null]
    );

    res.json({ results: rows, page: Number(page), limit: Number(limit) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la recherche des annonces.' });
  }
});

// GET /api/listings/:id — détail d'une annonce (+ incrémente le compteur de vues)
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(`SELECT * FROM listings WHERE id = ?`, [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Annonce introuvable.' });

    const [photos] = await pool.query(
      `SELECT url, position FROM listing_photos WHERE listing_id = ? ORDER BY position`,
      [req.params.id]
    );

    await pool.query(`UPDATE listings SET views_count = views_count + 1 WHERE id = ?`, [req.params.id]);

    res.json({ ...rows[0], photos });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la récupération de l\'annonce.' });
  }
});

/**
 * POST /api/listings — publier une annonce (propriétaire uniquement)
 * Calcule automatiquement le score de fraude à la création.
 */
router.post(
  '/',
  requireAuth,
  requireRole('owner', 'admin'),
  [
    body('title').trim().isLength({ min: 5 }),
    body('type').isIn(['appartement', 'maison', 'studio', 'chambre']),
    body('price').isFloat({ min: 1 }),
    body('rooms').isInt({ min: 0 }),
    body('city').notEmpty(),
    body('region').notEmpty(),
    body('latitude').isFloat(),
    body('longitude').isFloat(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const {
      title, description, type, price, rooms, surface_sqm, floor,
      amenities = [], address, city, region, latitude, longitude, photos = [],
    } = req.body;

    try {
      const [result] = await pool.query(
        `INSERT INTO listings
          (owner_id, title, description, type, price, rooms, surface_sqm, floor, amenities,
           address, city, region, latitude, longitude, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [
          req.user.id, title, description || null, type, price, rooms, surface_sqm || null,
          floor ?? null, JSON.stringify(amenities), address || null, city, region, latitude, longitude,
        ]
      );

      const listingId = result.insertId;

      if (photos.length > 0) {
        const values = photos.map((url, i) => [listingId, url, i]);
        await pool.query(`INSERT INTO listing_photos (listing_id, url, position) VALUES ?`, [values]);
      }

      // Scoring de fraude automatique à la publication
      const fraudResult = await computeFraudScore({
        owner_id: req.user.id, price, surface_sqm, city, region,
        description, photo_count: photos.length,
      });
      await pool.query(
        `UPDATE listings SET fraud_score = ?, is_flagged = ? WHERE id = ?`,
        [fraudResult.fraud_score, fraudResult.is_flagged, listingId]
      );

      res.status(201).json({ id: listingId, fraud_check: fraudResult });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erreur lors de la publication de l\'annonce.' });
    }
  }
);

// PUT /api/listings/:id — modifier une annonce (propriétaire ou admin uniquement)
router.put('/:id', requireAuth, requireRole('owner', 'admin'), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT owner_id FROM listings WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Annonce introuvable.' });
    if (rows[0].owner_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Vous ne pouvez modifier que vos propres annonces.' });
    }

    const allowedFields = [
      'title', 'description', 'type', 'price', 'rooms', 'surface_sqm',
      'floor', 'amenities', 'address', 'city', 'region', 'latitude', 'longitude',
    ];
    const updates = [];
    const params = [];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates.push(`${field} = ?`);
        params.push(field === 'amenities' ? JSON.stringify(req.body[field]) : req.body[field]);
      }
    }
    if (updates.length === 0) return res.status(400).json({ error: 'Aucun champ à mettre à jour.' });

    params.push(req.params.id);
    await pool.query(`UPDATE listings SET ${updates.join(', ')} WHERE id = ?`, params);
    res.json({ message: 'Annonce mise à jour.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la mise à jour.' });
  }
});

// DELETE /api/listings/:id
router.delete('/:id', requireAuth, requireRole('owner', 'admin'), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT owner_id FROM listings WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Annonce introuvable.' });
    if (rows[0].owner_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Vous ne pouvez supprimer que vos propres annonces.' });
    }
    await pool.query('DELETE FROM listings WHERE id = ?', [req.params.id]);
    res.json({ message: 'Annonce supprimée.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la suppression.' });
  }
});

// GET /api/listings/owner/mine — annonces du propriétaire connecté + stats de vues
router.get('/owner/mine', requireAuth, requireRole('owner', 'admin'), async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT l.*, 
         (SELECT COUNT(*) FROM visit_requests WHERE listing_id = l.id) AS visit_requests_count
       FROM listings l WHERE owner_id = ? ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la récupération de vos annonces.' });
  }
});

module.exports = router;
