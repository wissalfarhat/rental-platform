import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import client from '../api/client';

const STATUS_LABELS = { approved: 'Approuvée', pending: 'En attente', rejected: 'Rejetée', suspended: 'Suspendue' };

export default function OwnerDashboard() {
  const [tab, setTab] = useState('listings');
  const [listings, setListings] = useState([]);
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      client.get('/listings/owner/mine'),
      client.get('/visits/owner/received'),
    ]).then(([l, v]) => {
      setListings(l.data);
      setVisits(v.data);
    }).finally(() => setLoading(false));
  }, []);

  async function handleDelete(id) {
    if (!confirm('Supprimer définitivement cette annonce ?')) return;
    await client.delete(`/listings/${id}`);
    setListings((prev) => prev.filter((l) => l.id !== id));
  }

  async function handleVisitAction(id, status) {
    await client.patch(`/visits/${id}`, { status });
    setVisits((prev) => prev.map((v) => (v.id === id ? { ...v, status } : v)));
  }

  if (loading) return <div className="container page">Chargement…</div>;

  return (
    <div className="container page">
      <div className="dash-header">
        <h1 style={{ margin: 0 }}>Espace propriétaire</h1>
        <Link to="/publish" className="btn btn-primary">+ Publier une annonce</Link>
      </div>

      <div className="tabs">
        <button className={`tab-btn ${tab === 'listings' ? 'active' : ''}`} onClick={() => setTab('listings')}>Mes annonces ({listings.length})</button>
        <button className={`tab-btn ${tab === 'visits' ? 'active' : ''}`} onClick={() => setTab('visits')}>Demandes de visite ({visits.length})</button>
      </div>

      {tab === 'listings' && (
        listings.length === 0 ? (
          <div className="empty-state"><h3>Aucune annonce publiée</h3><p>Publiez votre premier logement pour commencer à recevoir des demandes.</p></div>
        ) : (
          <table className="data-table">
            <thead>
              <tr><th>Annonce</th><th>Prix</th><th>Statut</th><th>Vues</th><th>Demandes</th><th></th></tr>
            </thead>
            <tbody>
              {listings.map((l) => (
                <tr key={l.id}>
                  <td><Link to={`/listings/${l.id}`}>{l.title}</Link><br /><span className="muted" style={{ fontSize: '0.8rem' }}>{l.city}, {l.region}</span></td>
                  <td>{Number(l.price).toLocaleString('fr-FR')} DT</td>
                  <td>
                    <span className={`badge badge-${l.status}`}>{STATUS_LABELS[l.status]}</span>
                    {!!l.is_flagged && <span className="badge badge-flagged" style={{ marginLeft: 6 }}>Signalée</span>}
                  </td>
                  <td>{l.views_count}</td>
                  <td>{l.visit_requests_count}</td>
                  <td><button className="btn btn-danger btn-sm" onClick={() => handleDelete(l.id)}>Supprimer</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      )}

      {tab === 'visits' && (
        visits.length === 0 ? (
          <div className="empty-state"><h3>Aucune demande de visite reçue</h3></div>
        ) : (
          <table className="data-table">
            <thead>
              <tr><th>Annonce</th><th>Locataire</th><th>Date souhaitée</th><th>Message</th><th>Statut</th><th></th></tr>
            </thead>
            <tbody>
              {visits.map((v) => (
                <tr key={v.id}>
                  <td>{v.title}</td>
                  <td>{v.tenant_name}<br /><span className="muted" style={{ fontSize: '0.8rem' }}>{v.tenant_phone}</span></td>
                  <td>{new Date(v.requested_date).toLocaleDateString('fr-FR')}</td>
                  <td>{v.message || '—'}</td>
                  <td><span className={`badge badge-${v.status === 'accepted' ? 'approved' : v.status === 'refused' ? 'rejected' : 'pending'}`}>
                    {v.status === 'accepted' ? 'Acceptée' : v.status === 'refused' ? 'Refusée' : 'En attente'}
                  </span></td>
                  <td>
                    {v.status === 'pending' && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-primary btn-sm" onClick={() => handleVisitAction(v.id, 'accepted')}>Accepter</button>
                        <button className="btn btn-secondary btn-sm" onClick={() => handleVisitAction(v.id, 'refused')}>Refuser</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      )}
    </div>
  );
}
