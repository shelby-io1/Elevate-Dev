import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { query } from '../config/db.js';
import { DATA_DIR, ensureDataDir } from '../config/paths.js';
import { authRequired, getOrCreateUserByAuthId } from '../middleware/auth.js';
import { signUp, signIn } from '../services/neonAuth.js';

const router = Router();

let paymentColsReady = false;
export async function ensureApplicationPaymentColumns() {
  if (paymentColsReady) return;
  await query('ALTER TABLE applications ADD COLUMN IF NOT EXISTS payment_screenshot_url TEXT');
  await query('ALTER TABLE applications ADD COLUMN IF NOT EXISTS payment_method TEXT');
  await query('ALTER TABLE applications ADD COLUMN IF NOT EXISTS payment_reference TEXT');
  paymentColsReady = true;
}

const ALLOWED_IMAGE_MIMES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

function savePaymentScreenshot(base64Data, mimeType) {
  if (!base64Data || typeof base64Data !== 'string') {
    throw new Error('Payment screenshot is required');
  }
  let raw = base64Data.trim();
  let detectedMime = (mimeType || '').toLowerCase();
  const dataUrlMatch = raw.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (dataUrlMatch) {
    detectedMime = dataUrlMatch[1].toLowerCase();
    raw = dataUrlMatch[2];
  }
  const ext = ALLOWED_IMAGE_MIMES[detectedMime];
  if (!ext) {
    throw new Error('Payment screenshot must be a PNG, JPG, WEBP, or GIF image');
  }
  const buf = Buffer.from(raw, 'base64');
  if (!buf.length) throw new Error('Uploaded payment screenshot is empty');
  if (buf.length > 6 * 1024 * 1024) {
    throw new Error('Payment screenshot must be smaller than 6 MB');
  }
  ensureDataDir();
  const filename = `payment-${randomUUID()}.${ext}`;
  writeFileSync(join(DATA_DIR, filename), buf);
  return `/api/files/${filename}`;
}

async function resolveApplicantUser({ name, email, password, authMode }) {
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanName = (name || '').trim();
  if (!cleanEmail || !password) {
    const err = new Error('Email and password are required');
    err.status = 400;
    throw err;
  }

  if (authMode === 'signin') {
    let data;
    try {
      data = await signIn({ email: cleanEmail, password });
    } catch (e) {
      const err = new Error('Invalid email or password');
      err.status = 401;
      throw err;
    }
    const appUser = await getOrCreateUserByAuthId(data.user.id, {
      email: data.user.email,
      name: cleanName || data.user.name,
    });
    return { appUser, email: data.user.email };
  }

  if (!cleanName) {
    const err = new Error('Full name is required');
    err.status = 400;
    throw err;
  }
  if (password.length < 8) {
    const err = new Error('Password must be at least 8 characters');
    err.status = 400;
    throw err;
  }

  try {
    const data = await signUp({ name: cleanName, email: cleanEmail, password });
    const appUser = await getOrCreateUserByAuthId(data.user.id, {
      email: data.user.email,
      name: cleanName,
    });
    return { appUser, email: data.user.email };
  } catch (e) {
    const alreadyExists = e.code === 'USER_ALREADY_EXISTS' || /already/i.test(e.message || '');
    if (alreadyExists) {
      // If user already has an account, verify their password via signIn
      try {
        const data = await signIn({ email: cleanEmail, password });
        const appUser = await getOrCreateUserByAuthId(data.user.id, {
          email: data.user.email,
          name: cleanName || data.user.name,
        });
        return { appUser, email: data.user.email };
      } catch {
        const err = new Error('An account with this email already exists. Please enter the correct password or sign in.');
        err.status = 409;
        throw err;
      }
    }
    const err = new Error(e.message || 'Could not create applicant account');
    err.status = e.status === 400 ? 400 : 500;
    throw err;
  }
}

router.post('/', async (req, res) => {
  try {
    await ensureApplicationPaymentColumns();
    const {
      type = 'internship',
      trackId,
      paymentScreenshot,
      paymentScreenshotMime,
      paymentMethod,
      paymentReference,
      name,
      email,
      password,
      authMode,
    } = req.body || {};

    if (type !== 'internship') {
      return res.status(400).json({ error: 'Only internship applications are available' });
    }
    if (!trackId) return res.status(400).json({ error: 'Internship course is required' });

    const track = await query('SELECT * FROM internship_tracks WHERE id = $1', [trackId]);
    if (track.rows.length === 0) return res.status(400).json({ error: 'Unknown internship course' });

    let screenshotUrl;
    try {
      screenshotUrl = savePaymentScreenshot(paymentScreenshot, paymentScreenshotMime);
    } catch (imgErr) {
      return res.status(400).json({ error: imgErr.message });
    }

    // Resolve applicant account from popup credentials
    const { appUser, email: applicantEmail } = await resolveApplicantUser({
      name,
      email,
      password,
      authMode,
    });

    const existing = await query(
      'SELECT * FROM applications WHERE user_id = $1 AND type = $2 AND track_id = $3',
      [appUser.id, 'internship', trackId]
    );

    if (existing.rows.length > 0) {
      const prev = existing.rows[0];
      if (prev.status === 'rejected') {
        await query(
          `UPDATE applications
           SET status = 'pending',
               payment_screenshot_url = $1,
               payment_method = $2,
               payment_reference = $3,
               applied_at = now(),
               decided_at = NULL,
               decided_by = NULL
           WHERE id = $4`,
          [screenshotUrl, (paymentMethod || '').trim() || null, (paymentReference || '').trim() || null, prev.id]
        );
        return res.json({
          success: true,
          email: applicantEmail,
          message: 'Application re-submitted with payment proof! Once an admin approves it, you can sign in to the Intern Portal.',
        });
      }
      return res.status(409).json({
        error: prev.status === 'approved'
          ? 'Your application for this course is already approved. You can sign in to the Intern Portal.'
          : 'You already have a pending application for this internship. Please wait for admin approval.',
      });
    }

    await query(
      `INSERT INTO applications (user_id, type, track_id, payment_screenshot_url, payment_method, payment_reference)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        appUser.id,
        'internship',
        trackId,
        screenshotUrl,
        (paymentMethod || '').trim() || null,
        (paymentReference || '').trim() || null,
      ]
    );

    res.json({
      success: true,
      email: applicantEmail,
      message: 'Application and payment proof submitted! Once an admin approves it, you can log in to the Intern Portal with your email and password.',
    });
  } catch (err) {
    console.error('[applications]', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Application failed' });
  }
});

router.get('/mine', authRequired, async (req, res) => {
  try {
    await ensureApplicationPaymentColumns();
    const r = await query(
      `SELECT a.*, t.title AS track_title, c.title AS course_title,
              c.price_pkr AS course_price
       FROM applications a
       LEFT JOIN internship_tracks t ON t.id = a.track_id
       LEFT JOIN courses c ON c.id = a.course_id
       WHERE a.user_id = $1
       ORDER BY a.applied_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, data: r.rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
