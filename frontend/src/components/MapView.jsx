import React from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Link } from 'react-router-dom';

// Fix icônes par défaut de Leaflet (bug connu avec les bundlers)
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

function RecenterOnChange({ center }) {
  const map = useMap();
  React.useEffect(() => {
    if (center) map.setView(center, map.getZoom());
  }, [center]);
  return null;
}

export default function MapView({ listings = [], center = [36.8065, 10.1815], zoom = 12 }) {
  return (
    <MapContainer center={center} zoom={zoom} scrollWheelZoom={true}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <RecenterOnChange center={center} />
      {listings.map((l) => (
        <Marker key={l.id} position={[Number(l.latitude), Number(l.longitude)]}>
          <Popup>
            <strong>{l.title}</strong>
            <br />
            {Number(l.price).toLocaleString('fr-FR')} DT / mois
            <br />
            <Link to={`/listings/${l.id}`}>Voir l'annonce →</Link>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
