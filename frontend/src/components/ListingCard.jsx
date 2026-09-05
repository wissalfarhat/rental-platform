import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import client from '../api/client';

const TYPE_LABELS = {
  appartement: 'Appartement',
  maison: 'Maison',
  studio: 'Studio',
  chambre: 'Chambre',
};

export default function ListingCard({ listing, isFavorite, onToggleFavorite }) {
  const { user } = useAuth();

  async function handleFavClick(e) {
    e.preventDefault();
    if (!user) return;
    try {
      if (isFavorite) {
        await client.delete(`/favorites/${listing.id}`);
      } else {
        await client.post(`/favorites/${listing.id}`);
      }
      onToggleFavorite?.(listing.id);
    } catch (err) {
      console.error(err);
    }
  }

  return (
    <Link to={`/listings/${listing.id}`} className="listing-card">
      <div
        className="listing-card-photo"
        style={{ backgroundImage: listing.cover_photo ? `url(${listing.cover_photo})` : 'none' }}
      >
        <span className="listing-card-type">{TYPE_LABELS[listing.type] || listing.type}</span>
        {user && (
          <button className="listing-card-fav" onClick={handleFavClick} title="Ajouter aux favoris">
            {isFavorite ? '❤️' : '🤍'}
          </button>
        )}
        <div className="listing-card-price-overlay">
          {Number(listing.price).toLocaleString('fr-FR')} DT <small>/ mois</small>
        </div>
      </div>
      <div className="listing-card-body">
        <div className="listing-card-title">{listing.title}</div>
        <div className="listing-card-meta">
          {listing.region}, {listing.city} · {listing.rooms} chambre{listing.rooms > 1 ? 's' : ''}
          {listing.surface_sqm ? ` · ${listing.surface_sqm} m²` : ''}
        </div>
        <div className="listing-card-tags">
          {(Array.isArray(listing.amenities) ? listing.amenities : []).slice(0, 3).map((a) => (
            <span className="tag" key={a}>{a}</span>
          ))}
        </div>
      </div>
    </Link>
  );
}
