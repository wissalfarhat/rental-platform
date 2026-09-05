import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import client from '../api/client';
import MapView from '../components/MapView';
import { useAuth } from '../context/AuthContext';

const TYPE_LABELS = { appartement: 'Appartement', maison: 'Maison', studio: 'Studio', chambre: 'Chambre' };

export default function ListingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [listing, setListing] = useState(null);
  const [error, setError] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [visitMessage, setVisitMessage] = useState('');
  const [visitStatus, setVisitStatus] = useState('');
  const [reportReason, setReportReason] = useState('');
  const [reportSent, setReportSent] = useState(false);
  const [showReportForm, setShowReportForm] = useState(false);

  useEffect(() => {
    client.get(`/listings/${id}`)
      .then(({ data }) => setListing(data))
      .catch(() => setError("Cette annonce n'existe pas ou a été supprimée."));
  }, [id]);

  async function handleVisitRequest(e) {
    e.preventDefault();
    try {
      await client.post('/visits', { listing_id: id, requested_date: visitDate, message: visitMessage });
      setVisitStatus('Demande envoyée ! Le propriétaire vous répondra bientôt.');
      setVisitDate('');
      setVisitMessage('');
    } catch (err) {
      setVisitStatus(err.response?.data?.error || 'Erreur lors de la demande.');
    }
  }

  async function handleReport(e) {
    e.preventDefault();
    try {
      await client.post('/reports', { listing_id: id, reason: reportReason });
      setReportSent(true);
    } catch (err) {
      console.error(err);
    }
  }

  if (error) return <div className="container page"><div className="empty-state"><h3>{error}</h3></div></div>;
  if (!listing) return <div className="container page">Chargement…</div>;

  return (
    <div className="container page">
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 32 }}>
        <div>
          <span className="tag" style={{ marginBottom: 10, display: 'inline-block' }}>{TYPE_LABELS[listing.type]}</span>
          <h1>{listing.title}</h1>
          <p className="muted">{listing.region}, {listing.city} — {listing.address}</p>

          {listing.photos?.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: 10, marginBottom: 24 }}>
              {listing.photos.map((p, i) => (
                <img key={i} src={p.url} alt={listing.title} style={{ width: '100%', aspectRatio: '4/3', objectFit: 'cover', borderRadius: 4 }} />
              ))}
            </div>
          )}

          <h3>Description</h3>
          <p>{listing.description || 'Aucune description fournie.'}</p>

          <h3>Caractéristiques</h3>
          <ul>
            <li>{listing.rooms} chambre(s)</li>
            {listing.surface_sqm && <li>{listing.surface_sqm} m²</li>}
            {listing.floor !== null && <li>Étage {listing.floor}</li>}
          </ul>

          {Array.isArray(listing.amenities) && listing.amenities.length > 0 && (
            <>
              <h3>Équipements</h3>
              <div className="listing-card-tags">
                {listing.amenities.map((a) => <span className="tag" key={a}>{a}</span>)}
              </div>
            </>
          )}

          <div style={{ height: 280, borderRadius: 4, overflow: 'hidden', marginTop: 24, border: '1px solid var(--ink-10)' }}>
            <MapView listings={[listing]} center={[Number(listing.latitude), Number(listing.longitude)]} zoom={15} />
          </div>

          <div style={{ marginTop: 20 }}>
            {!showReportForm ? (
              <button className="btn-ghost btn" onClick={() => setShowReportForm(true)}>🚨 Signaler cette annonce</button>
            ) : reportSent ? (
              <div className="success-banner">Merci, votre signalement a été transmis à notre équipe.</div>
            ) : (
              <form onSubmit={handleReport} className="card" style={{ padding: 16, maxWidth: 420 }}>
                <div className="field">
                  <label>Raison du signalement</label>
                  <input required value={reportReason} onChange={(e) => setReportReason(e.target.value)} placeholder="Ex : prix suspect, informations incohérentes…" />
                </div>
                <button className="btn btn-secondary btn-sm">Envoyer le signalement</button>
              </form>
            )}
          </div>
        </div>

        <div>
          <div className="card" style={{ padding: 22, position: 'sticky', top: 20 }}>
            <div className="listing-card-price" style={{ fontSize: '1.8rem' }}>
              {Number(listing.price).toLocaleString('fr-FR')} DT <small>/ mois</small>
            </div>

            {user ? (
              <>
                <h4 style={{ marginTop: 20 }}>Demander une visite</h4>
                {visitStatus && <div className="success-banner">{visitStatus}</div>}
                <form onSubmit={handleVisitRequest}>
                  <div className="field">
                    <label>Date souhaitée</label>
                    <input type="date" required value={visitDate} onChange={(e) => setVisitDate(e.target.value)} />
                  </div>
                  <div className="field">
                    <label>Message (optionnel)</label>
                    <textarea rows={3} value={visitMessage} onChange={(e) => setVisitMessage(e.target.value)} placeholder="Précisez vos disponibilités…" />
                  </div>
                  <button className="btn btn-primary btn-block">Envoyer la demande</button>
                </form>
              </>
            ) : (
              <p className="muted">Connectez-vous pour contacter le propriétaire ou demander une visite.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
