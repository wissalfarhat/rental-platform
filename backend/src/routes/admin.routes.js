const express = require('express');
const pool = require('../config/db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

// GET /api/admin/users — gestion des utilisateurs
router.get('/users', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, name, email, phone, role, is_banned, created_at FROM users ORDER BY created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la récupération des utilisateurs.' });
  }
});

// PATCH /api/admin/users/:id/ban — bannir / débannir un utilisateur
router.patch('/users/:id/ban', async (req, res) => {
  const { is_banned } = req.body;
  try {
    await pool.query('UPDATE users SET is_banned = ? WHERE id = ?', [!!is_banned, req.params.id]);
    res.json({ message: is_banned ? 'Utilisateur banni.' : 'Utilisateur réactivé.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la mise à jour de l\'utilisateur.' });
  }
});

// GET /api/admin/listings — toutes les annonces (avec filtre statut/flag)
router.get('/listings', async (req, res) => {
  const { status, flagged } = req.query;
  const conditions = [];
  const params = [];
  if (status) { conditions.push('l.status = ?'); params.push(status); }
  if (flagged === 'true') { conditions.push('l.is_flagged = TRUE'); }

  try {
    const [rows] = await pool.query(
      `SELECT l.*, u.name AS owner_name, u.email AS owner_email,
        (SELECT COUNT(*) FROM reports WHERE listing_id = l.id) AS report_count
       FROM listings l JOIN users u ON u.id = l.owner_id
       ${conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''}
       ORDER BY l.created_at DESC`,
      params
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la récupération des annonces.' });
  }
});

// PATCH /api/admin/listings/:id/validate — valider ou rejeter une annonce
router.patch('/listings/:id/validate', async (req, res) => {
  const { status } = req.body; // 'approved' | 'rejected' | 'suspended'
  if (!['approved', 'rejected', 'suspended'].includes(status)) {
    return res.status(400).json({ error: 'Statut invalide.' });
  }
  try {
    await pool.query('UPDATE listings SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ message: `Annonce mise à jour : ${status}.` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la validation de l\'annonce.' });
  }
});

// GET /api/admin/reports — liste des signalements
router.get('/reports', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.*, l.title AS listing_title, u.name AS reporter_name
       FROM reports r
       JOIN listings l ON l.id = r.listing_id
       JOIN users u ON u.id = r.reporter_id
       ORDER BY r.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la récupération des signalements.' });
  }
});

// PATCH /api/admin/reports/:id — marquer un signalement comme traité
router.patch('/reports/:id', async (req, res) => {
  const { status } = req.body; // 'reviewed' | 'dismissed'
  if (!['reviewed', 'dismissed'].includes(status)) {
    return res.status(400).json({ error: 'Statut invalide.' });
  }
  try {
    await pool.query('UPDATE reports SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ message: 'Signalement mis à jour.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la mise à jour du signalement.' });
  }
});

/**
 * GET /api/admin/stats — statistiques du dashboard
 *  - nombre d'annonces par mois (12 derniers mois)
 *  - logements par région
 *  - prix moyen par région
 */
router.get('/stats', async (req, res) => {
  try {
    const [byMonth] = await pool.query(`
      SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS count
      FROM listings
      WHERE created_at > (NOW() - INTERVAL 12 MONTH)
      GROUP BY month ORDER BY month ASC
    `);

    const [byRegion] = await pool.query(`
      SELECT region, city, COUNT(*) AS listing_count, ROUND(AVG(price), 2) AS avg_price
      FROM listings
      WHERE status = 'approved'
      GROUP BY region, city ORDER BY listing_count DESC
    `);

    const [totals] = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM users) AS total_users,
        (SELECT COUNT(*) FROM listings) AS total_listings,
        (SELECT COUNT(*) FROM listings WHERE status = 'pending') AS pending_listings,
        (SELECT COUNT(*) FROM listings WHERE is_flagged = TRUE) AS flagged_listings,
        (SELECT COUNT(*) FROM reports WHERE status = 'pending') AS pending_reports
    `);

    res.json({
      totals: totals[0],
      listings_per_month: byMonth,
      listings_per_region: byRegion,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la récupération des statistiques.' });
  }
});

module.exports = router;
