const jwt = require('jsonwebtoken');

/**
 * Vérifie le token JWT présent dans le header Authorization: Bearer <token>
 * et attache l'utilisateur décodé à req.user
 */
function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentification requise.' });
  }

  const token = header.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // { id, role, name, email }
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token invalide ou expiré.' });
  }
}

/**
 * Autorise uniquement les rôles donnés. À utiliser après requireAuth.
 * Usage: requireRole('owner', 'admin')
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Accès refusé : rôle insuffisant." });
    }
    next();
  };
}

/**
 * Attache req.user si un token valide est présent, mais ne bloque pas
 * la requête si absent (utile pour les routes publiques personnalisées,
 * ex: recommandations qui varient si connecté ou non).
 */
function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.split(' ')[1];
    try {
      req.user = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      // token invalide -> on ignore simplement, requête traitée comme anonyme
    }
  }
  next();
}

module.exports = { requireAuth, requireRole, optionalAuth };
