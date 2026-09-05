import React, { useEffect, useState } from 'react';
import client from '../api/client';

const STATUS_LABELS = { approved: 'Approuvée', pending: 'En attente', rejected: 'Rejetée', suspended: 'Suspendue' };

export default function AdminDashboard() {
  const [tab, setTab] = useState('stats');
  const [stats, setStats] = useState(null);
  const [listings, setListings] = useState([]);
  const [reports, setReports] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadAll(); }, []);

  function loadAll() {
    setLoading(true);
    Promise.all([
      client.get('/admin/stats'),
      client.get('/admin/listings'),
      client.get('/admin/reports'),
      client.get('/admin/users'),
    ]).then(([s, l, r, u]) => {
      setStats(s.data);
      setListings(l.data);
      setReports(r.data);
      setUsers(u.data);
    }).finally(() => setLoading(false));
  }

  async function validateListing(id, status) {
    await client.patch(`/admin/listings/${id}/validate`, { status });
    setListings((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
  }

  async function resolveReport(id, status) {
    await client.patch(`/admin/reports/${id}`, { status });
    setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
  }

  async function toggleBan(id, isBanned) {
    await client.patch(`/admin/users/${id}/ban`, { is_banned: !isBanned });
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, is_banned: !isBanned } : u)));
  }

  if (loading) return <div className="container page">Chargement…</div>;

  return (
    <div className="container page">
      <h1>Administration</h1>

      <div className="tabs">
        <button className={`tab-btn ${tab === 'stats' ? 'active' : ''}`} onClick={() => setTab('stats')}>Statistiques</button>
        <button className={`tab-btn ${tab === 'listings' ? 'active' : ''}`} onClick={() => setTab('listings')}>Annonces ({listings.length})</button>
        <button className={`tab-btn ${tab === 'reports' ? 'active' : ''}`} onClick={() => setTab('reports')}>Signalements ({reports.filter(r=>r.status==='pending').length})</button>
        <button className={`tab-btn ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>Utilisateurs ({users.length})</button>
      </div>

      {tab === 'stats' && stats && (
        <>
          <div className="stat-grid">
            <div className="stat-card"><div className="value">{stats.totals.total_users}</div><div className="label">Utilisateurs</div></div>
            <div className="stat-card"><div className="value">{stats.totals.total_listings}</div><div className="label">Annonces au total</div></div>
            <div className="stat-card"><div className="value">{stats.totals.pending_listings}</div><div className="label">En attente de validation</div></div>
            <div className="stat-card"><div className="value">{stats.totals.flagged_listings}</div><div className="label">Annonces signalées</div></div>
            <div className="stat-card"><div className="value">{stats.totals.pending_reports}</div><div className="label">Signalements à traiter</div></div>
          </div>

          <h3>Annonces par mois</h3>
          <table className="data-table" style={{ marginBottom: 32 }}>
            <thead><tr><th>Mois</th><th>Nombre d'annonces</th></tr></thead>
            <tbody>
              {stats.listings_per_month.map((row) => (
                <tr key={row.month}><td>{row.month}</td><td>{row.count}</td></tr>
              ))}
            </tbody>
          </table>

          <h3>Logements par région</h3>
          <table className="data-table">
            <thead><tr><th>Région</th><th>Ville</th><th>Nombre d'annonces</th><th>Prix moyen</th></tr></thead>
            <tbody>
              {stats.listings_per_region.map((row) => (
                <tr key={`${row.city}-${row.region}`}>
                  <td>{row.region}</td><td>{row.city}</td><td>{row.listing_count}</td>
                  <td>{Number(row.avg_price).toLocaleString('fr-FR')} DT</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {tab === 'listings' && (
        <table className="data-table">
          <thead><tr><th>Annonce</th><th>Propriétaire</th><th>Prix</th><th>Score fraude</th><th>Statut</th><th></th></tr></thead>
          <tbody>
            {listings.map((l) => (
              <tr key={l.id}>
                <td>{l.title}<br /><span className="muted" style={{ fontSize: '0.8rem' }}>{l.city}, {l.region}</span></td>
                <td>{l.owner_name}<br /><span className="muted" style={{ fontSize: '0.8rem' }}>{l.owner_email}</span></td>
                <td>{Number(l.price).toLocaleString('fr-FR')} DT</td>
                <td>
                  <span className={`badge ${l.fraud_score >= 50 ? 'badge-flagged' : l.fraud_score >= 25 ? 'badge-pending' : 'badge-approved'}`}>
                    {l.fraud_score}/100
                  </span>
                  {l.report_count > 0 && <div className="muted" style={{ fontSize: '0.78rem', marginTop: 3 }}>{l.report_count} signalement(s)</div>}
                </td>
                <td><span className={`badge badge-${l.status}`}>{STATUS_LABELS[l.status]}</span></td>
                <td>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {l.status !== 'approved' && <button className="btn btn-primary btn-sm" onClick={() => validateListing(l.id, 'approved')}>Valider</button>}
                    {l.status !== 'rejected' && <button className="btn btn-danger btn-sm" onClick={() => validateListing(l.id, 'rejected')}>Rejeter</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {tab === 'reports' && (
        reports.length === 0 ? <div className="empty-state"><h3>Aucun signalement</h3></div> : (
          <table className="data-table">
            <thead><tr><th>Annonce</th><th>Signalé par</th><th>Raison</th><th>Statut</th><th></th></tr></thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id}>
                  <td>{r.listing_title}</td>
                  <td>{r.reporter_name}</td>
                  <td>{r.reason}</td>
                  <td><span className={`badge ${r.status === 'pending' ? 'badge-pending' : r.status === 'reviewed' ? 'badge-approved' : 'badge-rejected'}`}>{r.status}</span></td>
                  <td>
                    {r.status === 'pending' && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-primary btn-sm" onClick={() => resolveReport(r.id, 'reviewed')}>Traiter</button>
                        <button className="btn btn-secondary btn-sm" onClick={() => resolveReport(r.id, 'dismissed')}>Ignorer</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      )}

      {tab === 'users' && (
        <table className="data-table">
          <thead><tr><th>Nom</th><th>Email</th><th>Rôle</th><th>Statut</th><th></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td><td>{u.email}</td><td>{u.role}</td>
                <td>{u.is_banned ? <span className="badge badge-flagged">Banni</span> : <span className="badge badge-approved">Actif</span>}</td>
                <td>
                  {u.role !== 'admin' && (
                    <button className={`btn btn-sm ${u.is_banned ? 'btn-secondary' : 'btn-danger'}`} onClick={() => toggleBan(u.id, u.is_banned)}>
                      {u.is_banned ? 'Réactiver' : 'Bannir'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
