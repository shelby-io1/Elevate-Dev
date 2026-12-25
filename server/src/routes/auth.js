import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { signUp, signIn, signOut } from '../services/neonAuth.js';
import { getOrCreateUserByAuthId, authRequired, COOKIE_NAME, ADMIN_COOKIE_NAME } from '../middleware/auth.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again in a few minutes.' },
});

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL),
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

router.post('/signup', authLimiter, async (req, res) => {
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

router.post('/signin', authLimiter, async (req, res) => {
  try {
    const { email, password, scope } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    const data = await signIn({ email, password });
    const user = data.user;
    const appUser = await getOrCreateUserByAuthId(user.id, { email: user.email, name: user.name });
    const targetCookie = scope === 'admin' ? ADMIN_COOKIE_NAME : COOKIE_NAME;
    if (data.token) res.cookie(targetCookie, data.token, COOKIE_OPTS);
    res.json({ user: serializeUser(appUser, user.email), success: true });
  } catch (err) {
    console.error('[auth/signin]', err.message);
    const isAuthFailure =
      err.status === 400
      || err.status === 401
      || /invalid\s+(email|password|credentials)/i.test(err.message || '');
    const msg = isAuthFailure ? 'Invalid email or password' : err.message || 'Sign in failed';
    res.status(isAuthFailure ? 401 : 500).json({ error: msg });
  }
});

router.post('/signout', async (req, res) => {
  const scope = req.body?.scope || req.query?.scope;
  const cookieName = scope === 'admin' ? ADMIN_COOKIE_NAME : COOKIE_NAME;
  try {
    const token = req.cookies?.[cookieName];
    if (token) await signOut(token).catch(() => {});
  } catch {}
  res.clearCookie(cookieName, { path: '/' });
  res.json({ success: true });
});

router.get('/me', authRequired, (req, res) => {
  res.json({ user: req.user });
});

export default router;
