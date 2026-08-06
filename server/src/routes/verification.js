import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { query } from '../config/db.js';
import { generateCertificatePDF } from '../services/pdf.js';
import { existsSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const router = Router();
const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, '..', '..', 'data');

const verifyLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many verification attempts. Please try again later.' },
});

router.get('/', verifyLimiter, async (req, res) => {
  try {
    const { studentId, email } = req.query;
    const isEmail = Boolean(email && !studentId);
    const key = isEmail ? email.trim().toLowerCase() : (studentId || '').trim();

    if (!key) return res.status(400).json({ success: false, error: 'Missing studentId or email' });

    let row = null;
    if (isEmail) {
      const r = await query(
        `SELECT i.*, au.email
         FROM interns i JOIN users u ON u.id = i.user_id
         JOIN neon_auth.user au ON au.id = u.auth_id
         WHERE lower(au.email) = $1`,
        [key]
      );
      row = r.rows[0];
    } else {
      const r = await query(
        `SELECT i.*, au.email
         FROM interns i JOIN users u ON u.id = i.user_id
         JOIN neon_auth.user au ON au.id = u.auth_id
         WHERE i.student_id ILIKE $1`,
        [key]
      );
      row = r.rows[0];
    }

    if (!row) {
      return res.json({ success: false, error: 'not_found' });
    }

    const now = new Date();
    const start = new Date(row.start_date);
    const end = new Date(row.end_date);
    const daysElapsed = Math.floor((now - start) / (1000 * 60 * 60 * 24));
    const issueDate = new Date(end.getTime() + 24 * 60 * 60 * 1000);

    const hasStudentId = Boolean(row.student_id);
    let status;
    if (!hasStudentId) {
      status = daysElapsed > 13 ? 'submit-needed' : 'pending';
    } else if (now < issueDate) {
      status = 'pending';
    } else {
      status = 'valid';
    }

    const track = row.track_id
      ? (await query('SELECT title FROM internship_tracks WHERE id = $1', [row.track_id])).rows[0]
      : null;

    const payload = {
      fullName: row.full_name ?? '',
      firstName: (row.full_name || '').split(' ')[0] ?? '',
      lastName: (row.full_name || '').split(' ').slice(1).join(' ') ?? '',
      email: row.email,
      domain: track?.title || 'Internship Program',
      course: track?.title || 'Internship Program',
      studentId: row.student_id || '',
      certificateId: row.student_id || '',
      id: row.student_id || '',
      startDate: row.start_date?.toISOString?.() ?? String(row.start_date),
      endDate: row.end_date?.toISOString?.() ?? String(row.end_date),
      issueDate: issueDate.toISOString(),
      status,
    };

    res.json({ success: true, data: payload });
  } catch (err) {
    console.error('[verify]', err.message);
    res.status(500).json({ success: false, error: 'Verification error' });
  }
});

// --- Public certificate PDF (for recruiters / verification page) ---
router.get('/certificate', verifyLimiter, async (req, res) => {
  try {
    const { studentId } = req.query;
    const key = (studentId || '').trim();
    if (!key) return res.status(400).json({ success: false, error: 'Missing studentId' });

    const r = await query(
      `SELECT i.*, t.title AS course
       FROM interns i LEFT JOIN internship_tracks t ON t.id = i.track_id
       WHERE i.student_id ILIKE $1`,
      [key]
    );
    const intern = r.rows[0];
    if (!intern) return res.status(404).json({ success: false, error: 'not_found' });

    const end = new Date(intern.end_date);
    const issueDate = new Date(end.getTime() + 24 * 60 * 60 * 1000);
    if (!intern.student_id || new Date() < issueDate) {
      return res.status(403).json({ success: false, error: 'Certificate not yet available' });
    }

    const filePath = join(DATA_DIR, `cert-${intern.id}.pdf`);
    let pdf;
    if (existsSync(filePath)) {
      pdf = readFileSync(filePath);
    } else {
      pdf = await generateCertificatePDF({
        fullName: intern.full_name,
        course: intern.course || 'Internship Program',
        studentId: intern.student_id,
        issueDate: issueDate.toLocaleDateString('en-GB'),
        certificateId: intern.student_id,
      });
      writeFileSync(filePath, pdf);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="ElevateDev-Certificate-${intern.student_id}.pdf"`);
    res.send(pdf);
  } catch (err) {
    console.error('[verify/certificate]', err.message);
    res.status(500).json({ success: false, error: 'Certificate fetch failed' });
  }
});

export default router;
