import React, { useState } from 'react';

const TUNISIAN_CITIES = ['Tunis', 'Ariana', 'Sousse', 'Sfax', 'Nabeul', 'Bizerte', 'Monastir'];

export default function FilterBar({ initial = {}, onSearch }) {
  const [filters, setFilters] = useState({
    city: initial.city || '',
    minPrice: initial.minPrice || '',
    maxPrice: initial.maxPrice || '',
    rooms: initial.rooms || '',
    type: initial.type || '',
  });

  function update(field, value) {
    setFilters((f) => ({ ...f, [field]: value }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    onSearch(filters);
  }

  return (
    <form className="filter-bar" onSubmit={handleSubmit}>
      <div className="field">
        <label>Ville</label>
        <select value={filters.city} onChange={(e) => update('city', e.target.value)}>
          <option value="">Toutes les villes</option>
          {TUNISIAN_CITIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label>Prix min (DT)</label>
        <input type="number" placeholder="0" value={filters.minPrice} onChange={(e) => update('minPrice', e.target.value)} />
      </div>
      <div className="field">
        <label>Prix max (DT)</label>
        <input type="number" placeholder="2000" value={filters.maxPrice} onChange={(e) => update('maxPrice', e.target.value)} />
      </div>
      <div className="field">
        <label>Chambres min.</label>
        <select value={filters.rooms} onChange={(e) => update('rooms', e.target.value)}>
          <option value="">Indifférent</option>
          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+</option>)}
        </select>
      </div>
      <div className="field">
        <label>Type</label>
        <select value={filters.type} onChange={(e) => update('type', e.target.value)}>
          <option value="">Tous types</option>
          <option value="appartement">Appartement</option>
          <option value="maison">Maison</option>
          <option value="studio">Studio</option>
          <option value="chambre">Chambre</option>
        </select>
      </div>
      <button type="submit" className="btn btn-primary">Rechercher</button>
    </form>
  );
}
