import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { query } from '../config/db.js';

const router = Router();

const contactLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many messages. Please wait a moment.' },
});

router.post('/', contactLimiter, async (req, res) => {
  try {
    const { name, email, subject, message } = req.body || {};
    if (!name?.trim() || !email?.trim() || !message?.trim()) {
      return res.status(400).json({ error: 'Name, email and message are required' });
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ error: 'Invalid email address' });
    }
    await query(
      `INSERT INTO contact_messages (name, email, subject, message) VALUES ($1,$2,$3,$4)`,
      [name.trim(), email.trim(), (subject || '').trim(), message.trim()]
    );
    res.json({ success: true, message: 'Message sent. We will get back to you soon.' });
  } catch (err) {
    console.error('[contact]', err.message);
    res.status(500).json({ error: 'Could not send message' });
  }
});

export default router;
