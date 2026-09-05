import React, { useEffect, useState } from 'react';
import client from '../api/client';
import ListingCard from '../components/ListingCard';

export default function Favorites() {
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    client.get('/favorites').then(({ data }) => setFavorites(data)).finally(() => setLoading(false));
  }, []);

  function handleToggle(id) {
    setFavorites((prev) => prev.filter((l) => l.id !== id));
  }

  if (loading) return <div className="container page">Chargement…</div>;

  return (
    <div className="container page">
      <h1>Mes favoris</h1>
      {favorites.length === 0 ? (
        <div className="empty-state">
          <h3>Aucun favori pour le moment</h3>
          <p>Cliquez sur le cœur d'une annonce pour la sauvegarder ici.</p>
        </div>
      ) : (
        <div className="listing-grid">
          {favorites.map((l) => (
            <ListingCard key={l.id} listing={l} isFavorite onToggleFavorite={handleToggle} />
          ))}
        </div>
      )}
    </div>
  );
}
