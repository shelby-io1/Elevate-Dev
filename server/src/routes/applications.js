import { Router } from 'express';
import { query } from '../config/db.js';
import { authRequired } from '../middleware/auth.js';

const router = Router();

router.post('/', authRequired, async (req, res) => {
  try {
    const { type = 'internship', trackId } = req.body || {};
    if (type !== 'internship') {
      return res.status(400).json({ error: 'Only internship applications are available' });
    }

    if (!trackId) return res.status(400).json({ error: 'Track is required' });
    const track = await query('SELECT * FROM internship_tracks WHERE id = $1', [trackId]);
    if (track.rows.length === 0) return res.status(400).json({ error: 'Unknown track' });
    const existing = await query(
      'SELECT * FROM applications WHERE user_id = $1 AND type = $2 AND track_id = $3',
      [req.user.id, 'internship', trackId]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'You have already applied for this internship' });
    }
    await query(
      `INSERT INTO applications (user_id, type, track_id) VALUES ($1,$2,$3)`,
      [req.user.id, 'internship', trackId]
    );

    res.json({ success: true, message: 'Application submitted successfully' });
  } catch (err) {
    console.error('[applications]', err.message);
    res.status(500).json({ error: 'Application failed' });
  }
});

router.get('/mine', authRequired, async (req, res) => {
  try {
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
