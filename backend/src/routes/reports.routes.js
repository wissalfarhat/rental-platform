const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// POST /api/reports — signaler une annonce
router.post(
  '/',
  requireAuth,
  [body('listing_id').isInt(), body('reason').trim().isLength({ min: 3 })],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { listing_id, reason, details } = req.body;
    try {
      await pool.query(
        `INSERT INTO reports (listing_id, reporter_id, reason, details) VALUES (?, ?, ?, ?)`,
        [listing_id, req.user.id, reason, details || null]
      );
      // Un signalement augmente légèrement la vigilance : on flague pour révision admin
      await pool.query(
        `UPDATE listings SET is_flagged = TRUE WHERE id = ?`,
        [listing_id]
      );
      res.status(201).json({ message: 'Signalement envoyé, merci. Notre équipe va l\'examiner.' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erreur lors de l\'envoi du signalement.' });
    }
  }
);

module.exports = router;
