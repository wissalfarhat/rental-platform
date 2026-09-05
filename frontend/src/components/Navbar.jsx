import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <header className="navbar">
      <div className="container">
        <Link to="/" className="navbar-brand">
          Toit<span>TN</span>
        </Link>
        <nav className="navbar-links">
          <Link to="/">Rechercher</Link>
          {user && <Link to="/favorites">Favoris</Link>}
          {(user?.role === 'owner' || user?.role === 'admin') && (
            <Link to="/owner">Espace propriétaire</Link>
          )}
          {user?.role === 'admin' && <Link to="/admin">Administration</Link>}
          {!user ? (
            <>
              <Link to="/login">Connexion</Link>
              <Link to="/register" className="navbar-cta">Publier une annonce</Link>
            </>
          ) : (
            <>
              <span style={{ opacity: 0.8, fontSize: '0.9rem' }}>Bonjour, {user.name.split(' ')[0]}</span>
              <button className="link-btn" onClick={handleLogout}>Déconnexion</button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
