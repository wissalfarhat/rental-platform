import React, { useEffect, useState, useCallback } from 'react';
import client from '../api/client';
import FilterBar from '../components/FilterBar';
import MapView from '../components/MapView';
import ListingCard from '../components/ListingCard';
import { useAuth } from '../context/AuthContext';

export default function Home() {
  const { user } = useAuth();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [recommendations, setRecommendations] = useState([]);

  const search = useCallback(async (filters = {}) => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (filters.city) params.city = filters.city;
      if (filters.minPrice) params.minPrice = filters.minPrice;
      if (filters.maxPrice) params.maxPrice = filters.maxPrice;
      if (filters.rooms) params.rooms = filters.rooms;
      if (filters.type) params.type = filters.type;

      const { data } = await client.get('/listings', { params });
      setResults(data.results);
    } catch (err) {
      setError("Impossible de charger les annonces. Vérifiez que l'API est démarrée.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    search();
    if (user) {
      client.get('/favorites').then(({ data }) => {
        setFavoriteIds(new Set(data.map((l) => l.id)));
      }).catch(() => {});
    }
    client.get('/ai/recommendations', { params: { limit: 4 } })
      .then(({ data }) => setRecommendations(data.recommendations))
      .catch(() => {});
  }, [search, user]);

  function toggleFavorite(id) {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  const mapCenter = results.length > 0
    ? [Number(results[0].latitude), Number(results[0].longitude)]
    : undefined;

  return (
    <div>
      <section className="hero">
        <div className="container hero-content">
          <h1>Trouvez votre prochain logement en Tunisie</h1>
          <p className="hero-sub">
            Des milliers d'appartements, maisons et studios à louer, avec estimation de prix
            et détection de fraude par IA pour chercher en toute confiance.
          </p>
          <div className="hero-stats">
            <div className="hero-stat"><div className="num">{results.length || '—'}</div><div className="lbl">logements disponibles</div></div>
            <div className="hero-stat"><div className="num">7</div><div className="lbl">villes couvertes</div></div>
            <div className="hero-stat"><div className="num">100%</div><div className="lbl">annonces vérifiées</div></div>
          </div>
        </div>
      </section>

      <div className="container search-card">
        <FilterBar onSearch={search} />
      </div>

      <div className="container page" style={{ paddingTop: 40 }}>
        {error && <div className="error-banner">{error}</div>}

        <div className="search-layout">
        <div className="search-results-col">
          <div className="section-title-row">
            <h3 style={{ margin: 0 }}>{loading ? 'Recherche…' : `${results.length} logement(s) trouvé(s)`}</h3>
          </div>

          {!loading && results.length === 0 && (
            <div className="empty-state">
              <h3>Aucun logement ne correspond à votre recherche</h3>
              <p>Essayez d'élargir votre budget ou de changer de ville.</p>
            </div>
          )}

          <div className="listing-grid">
            {results.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                isFavorite={favoriteIds.has(listing.id)}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </div>

          {recommendations.length > 0 && (
            <section style={{ marginTop: 44 }}>
              <h3>Vous pourriez aussi aimer</h3>
              <div className="listing-grid">
                {recommendations.map((listing) => (
                  <ListingCard key={`rec-${listing.id}`} listing={listing} isFavorite={favoriteIds.has(listing.id)} onToggleFavorite={toggleFavorite} />
                ))}
              </div>
            </section>
          )}
        </div>

          <div className="map-col">
            <MapView listings={results} center={mapCenter} />
          </div>
        </div>
      </div>
    </div>
  );
}
