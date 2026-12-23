import { Router } from 'express';
import { signUp, signIn, signOut } from '../services/neonAuth.js';
import { query } from '../config/db.js';
import {
  getOrCreateUserByAuthId,
  authRequired,
  COOKIE_NAME,
  HARDCODED_ADMIN,
  signLocalAdminToken,
} from '../middleware/auth.js';

const router = Router();

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/',
};

function serializeUser(appUser, email) {
  return {
    id: appUser.id,
    authId: appUser.auth_id,
    email,
    name: appUser.full_name || email?.split('@')[0],
    role: appUser.role,
  };
}

router.post('/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email and password are required' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    const data = await signUp({ name, email, password });
    const user = data.user;
    const appUser = await getOrCreateUserByAuthId(user.id, { email: user.email, name });
    if (data.token) res.cookie(COOKIE_NAME, data.token, COOKIE_OPTS);
    res.json({ user: serializeUser(appUser, user.email), success: true });
  } catch (err) {
    console.error('[auth/signup]', err.message);
    const msg =
      err.code === 'USER_ALREADY_EXISTS' || /already/.test(err.message || '')
        ? 'An account with this email already exists'
        : err.message || 'Sign up failed';
    res.status(err.status === 400 ? 400 : 500).json({ error: msg });
  }
});

router.post('/signin', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });

    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail === HARDCODED_ADMIN.email && password === HARDCODED_ADMIN.password) {
      let data = null;
      try {
        data = await signIn({ email: normalizedEmail, password });
      } catch {
        try {
          data = await signUp({ name: HARDCODED_ADMIN.name, email: normalizedEmail, password });
        } catch {
          data = null;
        }
      }

      if (data?.user) {
        const appUser = await getOrCreateUserByAuthId(data.user.id, {
          email: data.user.email,
          name: data.user.name || HARDCODED_ADMIN.name,
        });
        if (appUser.role !== 'admin') {
          await query(`UPDATE users SET role = 'admin', updated_at = now() WHERE id = $1`, [appUser.id]);
          appUser.role = 'admin';
        }
        if (data.token) res.cookie(COOKIE_NAME, data.token, COOKIE_OPTS);
        return res.json({ user: serializeUser(appUser, data.user.email), success: true });
      }

      // Fallback: issue a signed local admin session cookie (reusing DB user row if present)
      let existing = null;
      try {
        const r = await query(
          `SELECT u.* FROM users u JOIN neon_auth.user au ON au.id = u.auth_id WHERE lower(au.email) = $1`,
          [normalizedEmail]
        );
        existing = r.rows[0] || null;
        if (existing && existing.role !== 'admin') {
          await query(`UPDATE users SET role = 'admin', updated_at = now() WHERE id = $1`, [existing.id]);
          existing.role = 'admin';
        }
      } catch {}

      const adminUser = existing
        ? serializeUser(existing, normalizedEmail)
        : {
            id: '00000000-0000-0000-0000-000000000001',
            authId: '00000000-0000-0000-0000-000000000001',
            email: normalizedEmail,
            name: HARDCODED_ADMIN.name,
            role: 'admin',
          };
      const localToken = signLocalAdminToken(adminUser);
      res.cookie(COOKIE_NAME, localToken, COOKIE_OPTS);
      return res.json({ user: adminUser, success: true });
    }

    const data = await signIn({ email, password });
    const user = data.user;
    const appUser = await getOrCreateUserByAuthId(user.id, { email: user.email, name: user.name });
    if (data.token) res.cookie(COOKIE_NAME, data.token, COOKIE_OPTS);
    res.json({ user: serializeUser(appUser, user.email), success: true });
  } catch (err) {
    console.error('[auth/signin]', err.message);
    const msg = /invalid/i.test(err.message || '') ? 'Invalid email or password' : err.message || 'Sign in failed';
    res.status(err.status === 400 ? 401 : 500).json({ error: msg });
  }
});

router.post('/signout', authRequired, async (req, res) => {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (token) await signOut(token).catch(() => {});
  } catch {}
  res.clearCookie(COOKIE_NAME, { path: '/' });
  res.json({ success: true });
});

router.get('/me', authRequired, (req, res) => {
  res.json({ user: req.user });
});

export default router;
