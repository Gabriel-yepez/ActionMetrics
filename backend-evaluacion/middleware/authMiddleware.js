const jwt = require('jsonwebtoken');
const { Usuario } = require('../db/sequelize');

// Sin secreto por defecto: un valor fijo en el código permitiría falsificar tokens
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET no está definido. Configúralo en el archivo .env (p. ej. openssl rand -hex 32).');
}
if (JWT_SECRET.length < 32) {
  console.warn('ADVERTENCIA: JWT_SECRET tiene menos de 32 caracteres; usa un secreto más largo y aleatorio.');
}
const JWT_ALGORITHM = 'HS256';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
// Cookie "Secure" (solo HTTPS). Por defecto activa en producción; COOKIE_SECURE=false
// permite servir en producción sobre HTTP plano (p. ej. Docker en local o en una LAN).
const COOKIE_SECURE = process.env.COOKIE_SECURE
  ? process.env.COOKIE_SECURE === 'true'
  : IS_PRODUCTION;

/**
 * Genera un token JWT para un usuario
 */
const generateToken = (user) => {
  const payload = {
    id: user.id,
    nombre_usuario: user.nombre_usuario,
    id_rol: user.id_rol,
    id_departamento: user.id_departamento,
    // Versión de sesión: si cambia (logout, cambio de contraseña) el token deja de valer
    sv: user.sesion_version ?? 0,
  };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN, algorithm: JWT_ALGORITHM });
};

/**
 * Setea el token JWT como cookie httpOnly en la respuesta.
 */
const setTokenCookie = (res, token) => {
  // Parsear duración del JWT para maxAge de la cookie
  const maxAgeMs = parseExpiry(JWT_EXPIRES_IN);

  res.cookie('token', token, {
    httpOnly: true,
    secure: COOKIE_SECURE,
    sameSite: IS_PRODUCTION ? 'strict' : 'lax',
    maxAge: maxAgeMs,
    path: '/',
  });
};

/**
 * Limpia la cookie del token (para logout).
 */
const clearTokenCookie = (res) => {
  res.cookie('token', '', {
    httpOnly: true,
    secure: COOKIE_SECURE,
    sameSite: IS_PRODUCTION ? 'strict' : 'lax',
    maxAge: 0,
    path: '/',
  });
};

/**
 * Middleware que verifica el token JWT.
 * Busca primero en la cookie httpOnly, luego en el header Authorization como fallback.
 */
const verifyToken = async (req, res, next) => {
  // 1. Intentar leer de cookie httpOnly
  let token = req.cookies?.token;

  // 2. Fallback: header Authorization (para compatibilidad)
  if (!token) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    }
  }

  if (!token) {
    return res.status(401).json({ ok: false, data: null, message: 'Acceso denegado. Token no proporcionado.' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET, { algorithms: [JWT_ALGORITHM] });
  } catch (error) {
    // Si el token es inválido/expirado, limpiar la cookie
    clearTokenCookie(res);

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ ok: false, data: null, message: 'Token expirado. Inicie sesión nuevamente.' });
    }
    return res.status(401).json({ ok: false, data: null, message: 'Token inválido.' });
  }

  try {
    // Rol y departamento se leen de la BD: un usuario eliminado o con permisos
    // cambiados no conserva los del token hasta que expire.
    const user = await Usuario.findByPk(decoded.id, {
      attributes: ['id', 'nombre_usuario', 'id_rol', 'id_departamento', 'aprobado', 'sesion_version'],
    });
    // Usuario eliminado, cuenta no aprobada (o desactivada) o sesión cerrada después de
    // emitir el token (logout, cambio de contraseña): el token ya no vale
    if (!user || !user.aprobado || decoded.sv !== user.sesion_version) {
      clearTokenCookie(res);
      return res.status(401).json({ ok: false, data: null, message: 'Sesión no válida. Inicie sesión nuevamente.' });
    }
    const { aprobado: _a, sesion_version: _sv, ...plainUser } = user.get({ plain: true });
    req.user = plainUser;
    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Cierra todas las sesiones del usuario del token (si es válido): incrementa su versión de
 * sesión, así que el token deja de valer aunque alguien lo haya copiado antes del logout.
 */
const revokeSessions = async (token) => {
  if (!token) return;
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: [JWT_ALGORITHM] });
    await Usuario.increment('sesion_version', { where: { id: decoded.id, sesion_version: decoded.sv } });
  } catch {
    // Token inválido o expirado: no hay sesión que cerrar
  }
};

/**
 * Middleware que verifica si el usuario es admin de departamento (id_rol === 1) o super admin (id_rol === 3)
 */
const requireAdmin = (req, res, next) => {
  if (!req.user || (req.user.id_rol !== 1 && req.user.id_rol !== 3)) {
    return res.status(403).json({ ok: false, data: null, message: 'Acceso denegado. Se requieren permisos de administrador.' });
  }
  next();
};

/**
 * Middleware que verifica si el usuario es super admin (id_rol === 3)
 */
const requireSuperAdmin = (req, res, next) => {
  if (!req.user || req.user.id_rol !== 3) {
    return res.status(403).json({ ok: false, data: null, message: 'Acceso denegado. Se requieren permisos de super administrador.' });
  }
  next();
};

/**
 * Convierte strings tipo "8h", "30m", "7d" a milisegundos.
 */
function parseExpiry(expiry) {
  const match = expiry.match(/^(\d+)(s|m|h|d)$/);
  if (!match) return 8 * 60 * 60 * 1000; // fallback 8h
  const value = parseInt(match[1]);
  const unit = match[2];
  const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return value * (multipliers[unit] || 3600000);
}

module.exports = { generateToken, setTokenCookie, clearTokenCookie, verifyToken, revokeSessions, requireAdmin, requireSuperAdmin, JWT_SECRET };
