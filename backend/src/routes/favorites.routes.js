const express = require('express');
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/favorites — favoris de l'utilisateur connecté
router.get('/', requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT l.*, 
        (SELECT url FROM listing_photos WHERE listing_id = l.id ORDER BY position LIMIT 1) AS cover_photo
       FROM favorites f JOIN listings l ON l.id = f.listing_id
       WHERE f.user_id = ? ORDER BY f.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la récupération des favoris.' });
  }
});

// POST /api/favorites/:listingId
router.post('/:listingId', requireAuth, async (req, res) => {
  try {
    await pool.query(
      `INSERT IGNORE INTO favorites (user_id, listing_id) VALUES (?, ?)`,
      [req.user.id, req.params.listingId]
    );
    res.status(201).json({ message: 'Ajouté aux favoris.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de l\'ajout aux favoris.' });
  }
});

// DELETE /api/favorites/:listingId
router.delete('/:listingId', requireAuth, async (req, res) => {
  try {
    await pool.query(
      `DELETE FROM favorites WHERE user_id = ? AND listing_id = ?`,
      [req.user.id, req.params.listingId]
    );
    res.json({ message: 'Retiré des favoris.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la suppression du favori.' });
  }
});

module.exports = router;
