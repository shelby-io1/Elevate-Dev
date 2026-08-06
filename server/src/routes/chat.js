import { Router } from 'express';
import { query } from '../config/db.js';
import rateLimit from 'express-rate-limit';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const router = Router();
const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, '..', '..', 'data');
mkdirSync(DATA_DIR, { recursive: true });

const sendLimiter = rateLimit({ windowMs: 10 * 1000, max: 5, standardHeaders: true, legacyHeaders: false });

router.post('/onboard', sendLimiter, async (req, res) => {
  try {
    const { email, domain, message } = req.body || {};
    if (!email?.trim() || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ error: 'A valid email is required' });
    }
    const em = email.trim().toLowerCase();
    const existing = await query(
      `SELECT count(*)::int AS c FROM guest_messages WHERE lower(email) = $1`,
      [em]
    );
    if (existing.rows[0].c > 0) {
      return res.json({ success: true, status: 'already exists', message: 'Session exists' });
    }
    if (message?.trim()) {
      await query(
        `INSERT INTO guest_messages (email, sender, body, domain) VALUES ($1, 'guest', $2, $3)`,
        [em, message.trim(), domain || '']
      );
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/messages', async (req, res) => {
  try {
    const { email } = req.query;
    if (!email) return res.json({ success: true, data: [] });
    const r = await query(
      `SELECT * FROM guest_messages WHERE lower(email) = $1 ORDER BY created_at ASC`,
      [email.trim().toLowerCase()]
    );
    res.json({ success: true, data: r.rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/send', sendLimiter, async (req, res) => {
  try {
    const { email, message, image, imageMimeType, domain } = req.body || {};
    if (!email?.trim()) return res.status(400).json({ error: 'Email required' });
    if (!message?.trim() && !image) return res.status(400).json({ error: 'Message is empty' });

    let imageUrl = null;
    let mime = null;
    if (image) {
      const buf = Buffer.from(image, 'base64');
      const name = `guest-${Date.now()}.${(imageMimeType || 'image/png').split('/')[1] || 'png'}`;
      writeFileSync(join(DATA_DIR, name), buf);
      imageUrl = `/api/files/${name}`;
      mime = imageMimeType || 'image/png';
    }

    const ins = await query(
      `INSERT INTO guest_messages (email, sender, body, image_url, mime_type, domain)
       VALUES ($1, 'guest', $2, $3, $4, $5) RETURNING *`,
      [email.trim().toLowerCase(), message?.trim() || '', imageUrl, mime, domain || '']
    );
    res.json({ success: true, data: ins.rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/read', async (req, res) => {
  try {
    const { email } = req.body || {};
    if (email) {
      await query(
        `UPDATE guest_messages SET is_read = true WHERE lower(email) = $1 AND sender = 'support'`,
        [email.trim().toLowerCase()]
      );
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/ping', (req, res) => res.json({ success: true, pong: true }));

export default router;
