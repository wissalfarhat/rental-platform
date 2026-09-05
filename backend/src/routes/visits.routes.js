const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// POST /api/visits — demander une visite (locataire)
router.post(
  '/',
  requireAuth,
  [body('listing_id').isInt(), body('requested_date').isISO8601()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { listing_id, requested_date, message } = req.body;

    try {
      const [listingRows] = await pool.query('SELECT owner_id FROM listings WHERE id = ?', [listing_id]);
      if (listingRows.length === 0) return res.status(404).json({ error: 'Annonce introuvable.' });

      const [result] = await pool.query(
        `INSERT INTO visit_requests (listing_id, tenant_id, requested_date, message)
         VALUES (?, ?, ?, ?)`,
        [listing_id, req.user.id, requested_date, message || null]
      );

      await pool.query(
        `INSERT INTO notifications (user_id, type, content, link)
         VALUES (?, 'visit_request', ?, ?)`,
        [listingRows[0].owner_id, `Nouvelle demande de visite pour votre annonce.`, `/listings/${listing_id}`]
      );

      res.status(201).json({ id: result.insertId, message: 'Demande de visite envoyée.' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erreur lors de la demande de visite.' });
    }
  }
);

// GET /api/visits/tenant/mine — mes demandes envoyées (locataire)
router.get('/tenant/mine', requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT vr.*, l.title, l.city, l.region FROM visit_requests vr
       JOIN listings l ON l.id = vr.listing_id
       WHERE vr.tenant_id = ? ORDER BY vr.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la récupération de vos demandes.' });
  }
});

// GET /api/visits/owner/received — demandes reçues sur mes annonces (propriétaire)
router.get('/owner/received', requireAuth, requireRole('owner', 'admin'), async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT vr.*, l.title, u.name AS tenant_name, u.phone AS tenant_phone
       FROM visit_requests vr
       JOIN listings l ON l.id = vr.listing_id
       JOIN users u ON u.id = vr.tenant_id
       WHERE l.owner_id = ? ORDER BY vr.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la récupération des demandes reçues.' });
  }
});

// PATCH /api/visits/:id — accepter ou refuser une demande (propriétaire)
router.patch('/:id', requireAuth, requireRole('owner', 'admin'), async (req, res) => {
  const { status } = req.body; // 'accepted' | 'refused'
  if (!['accepted', 'refused'].includes(status)) {
    return res.status(400).json({ error: 'Statut invalide.' });
  }

  try {
    const [rows] = await pool.query(
      `SELECT vr.tenant_id, l.owner_id, l.title FROM visit_requests vr
       JOIN listings l ON l.id = vr.listing_id WHERE vr.id = ?`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Demande introuvable.' });
    if (rows[0].owner_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Action non autorisée.' });
    }

    await pool.query(`UPDATE visit_requests SET status = ? WHERE id = ?`, [status, req.params.id]);

    await pool.query(
      `INSERT INTO notifications (user_id, type, content)
       VALUES (?, 'visit_status', ?)`,
      [rows[0].tenant_id, `Votre demande de visite pour "${rows[0].title}" a été ${status === 'accepted' ? 'acceptée' : 'refusée'}.`]
    );

    res.json({ message: `Demande ${status === 'accepted' ? 'acceptée' : 'refusée'}.` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la mise à jour de la demande.' });
  }
});

module.exports = router;
