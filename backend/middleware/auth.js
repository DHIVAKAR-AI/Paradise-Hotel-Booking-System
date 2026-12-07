import jwt from 'jsonwebtoken';

function getJwtSecret() {
  return process.env.JWT_SECRET || 'paradise-hotel-dev-secret-change-in-production';
}

export function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

/**
 * Middleware to authenticate requests via Bearer JWT and optionally enforce role.
 */
export function requireAuth(requiredRole = null) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }

    try {
      const payload = verifyToken(token);
      if (requiredRole && payload.role !== requiredRole) {
        return res.status(403).json({ error: 'Access denied for this role.' });
      }
      req.user = payload;
      return next();
    } catch {
      return res.status(401).json({ error: 'Session expired or invalid token. Please log in again.' });
    }
  };
}
