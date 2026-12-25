import 'dotenv/config';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { query } from '../config/db.js';

let cachedJwks = null;
function getJwks() {
  if (!cachedJwks) {
    if (!process.env.NEON_AUTH_JWKS_URL) {
      throw new Error('NEON_AUTH_JWKS_URL environment variable is not configured');
    }
    cachedJwks = createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL));
  }
  return cachedJwks;
}

function getAudience() {
  if (process.env.NEON_AUTH_ORIGIN) return process.env.NEON_AUTH_ORIGIN;
  if (!process.env.NEON_AUTH_URL) {
    throw new Error('NEON_AUTH_URL or NEON_AUTH_ORIGIN environment variable is not configured');
  }
  return new URL(process.env.NEON_AUTH_URL).origin;
}

export const COOKIE_NAME = 'edev_session';
export const ADMIN_COOKIE_NAME = 'edev_admin_session';

export async function getOrCreateUserByAuthId(authId, { email = '', name = '' } = {}) {
  let r = await query('SELECT * FROM users WHERE auth_id = $1', [authId]);
  if (r.rows.length === 0) {
    r = await query(
      `INSERT INTO users (auth_id, full_name)
       VALUES ($1, $2)
       ON CONFLICT (auth_id) DO NOTHING
       RETURNING *`,
      [authId, name]
    );
    if (r.rows.length === 0) {
      r = await query('SELECT * FROM users WHERE auth_id = $1', [authId]);
    }
  }
  return r.rows[0];
}

export async function validateSessionToken(token) {
  if (!token) return null;
  const r = await query(
    `SELECT s.token, s."userId", s."expiresAt", u.email, u.name, u.role AS auth_role, u.banned
     FROM neon_auth.session s
     JOIN neon_auth.user u ON u.id = s."userId"
     WHERE s.token = $1`,
    [token]
  );
  const row = r.rows[0];
  if (!row) return null;
  if (row.banned) return null;
  if (new Date(row.expiresAt).getTime() < Date.now()) return null;
  return { authId: row.userId, email: row.email, name: row.name, token };
}

export async function verifyJwt(token) {
  try {
    const { payload } = await jwtVerify(token, getJwks(), { audience: getAudience() });
    return payload;
  } catch {
    return null;
  }
}

export async function loadUserFromAuthId(authId) {
  const appUser = await getOrCreateUserByAuthId(authId);
  if (appUser.status === 'disabled') return null;
  return appUser;
}

export function authRequired(req, res, next) {
  (async () => {
    let identity = null;

    const bearer = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : null;
    const isAdminScope = req.baseUrl?.startsWith('/api/admin')
      || req.query?.scope === 'admin'
      || req.body?.scope === 'admin';
    const cookieToken = isAdminScope
      ? (req.cookies?.[ADMIN_COOKIE_NAME] || req.cookies?.[COOKIE_NAME])
      : req.cookies?.[COOKIE_NAME];

    if (bearer) {
      const payload = await verifyJwt(bearer);
      if (payload) {
        const appUser = await loadUserFromAuthId(payload.sub);
        if (appUser) identity = { authId: payload.sub, email: payload.email, appUser };
      }
    } else if (cookieToken) {
      const session = await validateSessionToken(cookieToken);
      if (session) {
        const appUser = await loadUserFromAuthId(session.authId);
        if (appUser) identity = { authId: session.authId, email: session.email, appUser };
      }
    }

    if (!identity) return res.status(401).json({ error: 'Not authenticated' });
    const u = identity.appUser;
    req.user = {
      id: u.id,
      authId: identity.authId,
      email: identity.email,
      name: u.full_name || identity.email?.split('@')[0],
      role: u.role,
    };
    next();
  })().catch((err) => {
    console.error('[auth]', err);
    res.status(500).json({ error: 'Authentication error' });
  });
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  };
}
