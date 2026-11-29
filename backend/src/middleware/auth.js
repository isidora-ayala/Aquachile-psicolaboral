import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

const getJwtSecret = () => process.env.JWT_SECRET || 'dev-secret-change-in-production';

const revokedTokens = new Set();

/**
 * Genera un token JWT firmado para un usuario interno autenticado.
 */
export function signAccessToken(usuario) {
  return jwt.sign(
    {
      jti: crypto.randomUUID(),
      sub: usuario.id,
      email: usuario.email,
      nombre: usuario.nombre,
      rol: usuario.rol,
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
}

/**
 * Revoca un token JWT al cerrar sesión.
 */
export function revokeToken(token) {
  if (token) {
    revokedTokens.add(token);
  }
}

/**
 * Middleware de autenticación JWT obligatoria.
 */
export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token de autenticación requerido.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token || revokedTokens.has(token)) {
    return res.status(401).json({ error: 'Sesión expirada o cerrada. Inicia sesión nuevamente.' });
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());
    req.user = {
      id: Number(payload.sub),
      email: payload.email,
      nombre: payload.nombre,
      rol: payload.rol,
    };
    req.token = token;
    return next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado.' });
  }
}

/**
 * Middleware de autorización por rol de usuario interno.
 */
export function requireRole(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'No autenticado.' });
    }
    if (!rolesPermitidos.includes(req.user.rol)) {
      return res.status(403).json({
        error: `Acceso denegado. Se requiere rol: ${rolesPermitidos.join(' o ')}.`,
      });
    }
    return next();
  };
}
