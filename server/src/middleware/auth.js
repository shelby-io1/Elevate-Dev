import 'dotenv/config';
import jwt from 'jsonwebtoken';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { query } from '../config/db.js';

const jwks = createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL));
const AUDIENCE = process.env.NEON_AUTH_ORIGIN || new URL(process.env.NEON_AUTH_URL).origin;
const LOCAL_ADMIN_SECRET = process.env.SESSION_SECRET || 'elevatedev-local-admin-secret';

export const COOKIE_NAME = 'edev_session';

export const HARDCODED_ADMIN = {
  email: 'shahikhan2022@gmail.com',
  password: 'Abcd@1234',
  name: 'Admin',
};

export function signLocalAdminToken(user) {
  return jwt.sign(
    {
      kind: 'hardcoded_admin',
      id: user.id,
      authId: user.authId || user.id,
      email: user.email,
      name: user.name || HARDCODED_ADMIN.name,
      role: 'admin',
    },
    LOCAL_ADMIN_SECRET,
    { expiresIn: '7d' }
  );
}

export function verifyLocalAdminToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, LOCAL_ADMIN_SECRET);
    if (payload?.kind === 'hardcoded_admin' && payload.role === 'admin') {
      return payload;
    }
    return null;
  } catch {
    return null;
  }
}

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
    const { payload } = await jwtVerify(token, jwks, { audience: AUDIENCE });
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
    const cookieToken = req.cookies?.[COOKIE_NAME];

    if (bearer) {
      const payload = await verifyJwt(bearer);
      if (payload) {
        const appUser = await loadUserFromAuthId(payload.sub);
        if (appUser) identity = { authId: payload.sub, email: payload.email, appUser };
      }
    } else if (cookieToken) {
      const localAdmin = verifyLocalAdminToken(cookieToken);
      if (localAdmin) {
        req.user = {
          id: localAdmin.id,
          authId: localAdmin.authId,
          email: localAdmin.email,
          name: localAdmin.name,
          role: 'admin',
        };
        return next();
      }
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
