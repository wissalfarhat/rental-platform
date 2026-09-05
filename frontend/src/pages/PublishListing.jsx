import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../api/client';

const AMENITY_OPTIONS = ['wifi', 'parking', 'ascenseur', 'climatisation', 'chauffage', 'jardin', 'garage', 'piscine'];

export default function PublishListing() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '', description: '', type: 'appartement', price: '', rooms: 1,
    surface_sqm: '', floor: '', city: '', region: '', address: '',
    latitude: '', longitude: '', amenities: [], photos: [''],
  });
  const [estimate, setEstimate] = useState(null);
  const [estimating, setEstimating] = useState(false);
  const [fraudPreview, setFraudPreview] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function toggleAmenity(a) {
    setForm((f) => ({
      ...f,
      amenities: f.amenities.includes(a) ? f.amenities.filter((x) => x !== a) : [...f.amenities, a],
    }));
  }

  async function handleEstimate() {
    if (!form.city || !form.region || !form.surface_sqm) return;
    setEstimating(true);
    try {
      const { data } = await client.post('/ai/estimate-price', {
        city: form.city, region: form.region, surface_sqm: Number(form.surface_sqm),
        rooms: Number(form.rooms), floor: form.floor ? Number(form.floor) : 0,
        amenities: form.amenities,
      });
      setEstimate(data);
    } catch (err) {
      console.error(err);
    } finally {
      setEstimating(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        rooms: Number(form.rooms),
        surface_sqm: form.surface_sqm ? Number(form.surface_sqm) : null,
        floor: form.floor !== '' ? Number(form.floor) : null,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        photos: form.photos.filter(Boolean),
      };
      const { data } = await client.post('/listings', payload);
      setFraudPreview(data.fraud_check);
      setTimeout(() => navigate('/owner'), data.fraud_check.is_flagged ? 3500 : 1200);
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.errors?.[0]?.msg || 'Erreur lors de la publication.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container page" style={{ maxWidth: 720 }}>
      <h1>Publier une annonce</h1>
      <p className="muted">Remplissez les détails ci-dessous. Notre IA vous suggère un prix cohérent avec le marché local.</p>

      {error && <div className="error-banner">{error}</div>}
      {fraudPreview && (
        <div className={`ai-box ${fraudPreview.is_flagged ? 'warning' : ''}`}>
          <div className="ai-title">
            {fraudPreview.is_flagged ? '⚠️ Annonce mise en attente de vérification' : '✅ Annonce publiée et en attente de validation'}
          </div>
          {fraudPreview.is_flagged && (
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              {fraudPreview.signals.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="field">
          <label>Titre de l'annonce</label>
          <input required value={form.title} onChange={(e) => update('title', e.target.value)} placeholder="Ex : Bel appartement S+2 vue mer" />
        </div>

        <div className="field">
          <label>Description</label>
          <textarea rows={4} value={form.description} onChange={(e) => update('description', e.target.value)} placeholder="Décrivez le logement, son environnement, ses atouts…" />
        </div>

        <div className="field-row">
          <div className="field">
            <label>Type de logement</label>
            <select value={form.type} onChange={(e) => update('type', e.target.value)}>
              <option value="appartement">Appartement</option>
              <option value="maison">Maison</option>
              <option value="studio">Studio</option>
              <option value="chambre">Chambre</option>
            </select>
          </div>
          <div className="field">
            <label>Chambres</label>
            <input type="number" min={0} value={form.rooms} onChange={(e) => update('rooms', e.target.value)} />
          </div>
          <div className="field">
            <label>Étage</label>
            <input type="number" value={form.floor} onChange={(e) => update('floor', e.target.value)} placeholder="0 = RDC" />
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label>Ville</label>
            <input required value={form.city} onChange={(e) => update('city', e.target.value)} placeholder="Tunis" />
          </div>
          <div className="field">
            <label>Quartier / région</label>
            <input required value={form.region} onChange={(e) => update('region', e.target.value)} placeholder="Lac 2" />
          </div>
        </div>

        <div className="field">
          <label>Adresse (optionnel)</label>
          <input value={form.address} onChange={(e) => update('address', e.target.value)} />
        </div>

        <div className="field-row">
          <div className="field">
            <label>Latitude</label>
            <input required type="number" step="any" value={form.latitude} onChange={(e) => update('latitude', e.target.value)} placeholder="36.8365" />
          </div>
          <div className="field">
            <label>Longitude</label>
            <input required type="number" step="any" value={form.longitude} onChange={(e) => update('longitude', e.target.value)} placeholder="10.2411" />
          </div>
        </div>
        <p className="field-hint" style={{ marginTop: -12 }}>
          Astuce : trouvez les coordonnées de votre logement sur openstreetmap.org (clic droit → "Afficher l'adresse").
        </p>

        <div className="field">
          <label>Surface (m²)</label>
          <input required type="number" value={form.surface_sqm} onChange={(e) => update('surface_sqm', e.target.value)} onBlur={handleEstimate} />
        </div>

        <div className="field">
          <label>Équipements</label>
          <div className="listing-card-tags">
            {AMENITY_OPTIONS.map((a) => (
              <button
                type="button"
                key={a}
                onClick={() => { toggleAmenity(a); setTimeout(handleEstimate, 0); }}
                className="tag"
                style={{
                  border: 'none', cursor: 'pointer',
                  background: form.amenities.includes(a) ? 'var(--sea)' : 'var(--sea-light)',
                  color: form.amenities.includes(a) ? 'white' : 'var(--sea)',
                }}
              >
                {a}
              </button>
            ))}
          </div>
        </div>

        {(estimating || estimate) && (
          <div className="ai-box">
            <div className="ai-title">💰 Estimation de prix suggérée par l'IA</div>
            {estimating ? (
              <p style={{ margin: 0 }}>Calcul en cours…</p>
            ) : (
              <>
                <div className="ai-range">{estimate.estimated_min} – {estimate.estimated_max} DT/mois</div>
                <p className="field-hint" style={{ marginTop: 6 }}>
                  Confiance : {estimate.confidence} (basé sur {estimate.basis.sample_size} annonces comparables dans la zone)
                </p>
              </>
            )}
          </div>
        )}

        <div className="field">
          <label>Prix demandé (DT/mois)</label>
          <input required type="number" value={form.price} onChange={(e) => update('price', e.target.value)} />
        </div>

        <div className="field">
          <label>Photo (URL)</label>
          <input value={form.photos[0]} onChange={(e) => update('photos', [e.target.value])} placeholder="https://…" />
          <p className="field-hint">Le MVP accepte des URLs d'images. Un vrai upload de fichiers viendrait avec un stockage type S3.</p>
        </div>

        <button className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Publication…' : 'Publier l\'annonce'}
        </button>
      </form>
    </div>
  );
}
