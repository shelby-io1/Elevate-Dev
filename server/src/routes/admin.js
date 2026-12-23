import { Router } from 'express';
import { query } from '../config/db.js';
import { authRequired, requireRole } from '../middleware/auth.js';
import { generateOfferLetterPDF, generateCertificatePDF, generateLORPDF, generateInvoicePDF } from '../services/pdf.js';
import { VALID_PAGE_SLUGS, getAllPages, savePage } from '../services/pages.js';
import { ensureVerificationsTable, generateNextCertificateId } from '../services/verifications.js';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const router = Router();
const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, '..', '..', 'data');
mkdirSync(DATA_DIR, { recursive: true });

router.use(authRequired, requireRole('admin', 'mentor'));

function trackCode(title = '') {
  const map = {
    'full stack': 'FSD', 'frontend': 'FRT', 'backend': 'BCK', 'java': 'JAV',
    'python': 'PYT', 'data science': 'DSC', 'data analytics': 'DAN', 'ai': 'AIC',
    'generative ai': 'GEN', 'cloud': 'CLD', 'devops': 'DVS', 'cyber': 'CYB',
    'ui': 'UIX', 'ux': 'UIX', 'digital': 'DGM', 'stock': 'STK', 'autocad': 'CAD',
    'iot': 'IOT', 'blockchain': 'BLC', 'prompt': 'PMT', 'robotics': 'RBT', 'ml': 'MLE',
    'machine learning': 'MLE',
  };
  const t = title.toLowerCase();
  for (const [key, code] of Object.entries(map)) {
    if (t.includes(key)) return code;
  }
  return title.split(' ').map((w) => w[0]).join('').slice(0, 3).toUpperCase() || 'INT';
}

async function nextStudentId(trackTitle) {
  const prefix = trackCode(trackTitle);
  const r = await query(
    `SELECT max(seq) AS m FROM (SELECT split_part(student_id, '-', 2)::int AS seq FROM interns WHERE student_id LIKE $1 AND student_id LIKE '%-%') x`,
    [`${prefix}-%`]
  );
  const next = (r.rows[0].m || 0) + 1;
  return `${prefix}-${String(next).padStart(5, '0')}`;
}

function addDays(dateStr, days) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function seedProjects(internId, startDate, endDate) {
  const titles = ['Project 1', 'Project 2', 'Project 3', 'Project 4'];
  for (let i = 1; i <= 4; i++) {
    const due = i < 4 ? addDays(startDate, (i - 1) * 5 + 7) : endDate;
    await query(
      `INSERT INTO intern_projects (intern_id, number, title, due_date, status)
       VALUES ($1,$2,$3,$4,'locked')`,
      [internId, i, titles[i - 1], due]
    );
  }
}

async function issueOfferLetterPdf(intern) {
  const pdf = await generateOfferLetterPDF({
    fullName: intern.full_name,
    course: intern.course,
    startDate: intern.start_date.toISOString().slice(0, 10),
    endDate: intern.end_date.toISOString().slice(0, 10),
    cohort: intern.cohort,
  });
  const p = join(DATA_DIR, `offer-${intern.id}.pdf`);
  writeFileSync(p, pdf);
  return `/api/files/offer-${intern.id}.pdf`;
}

// --- Admin Profile ---
router.get('/profile', async (req, res) => {
  try {
    const r = await query(
      `SELECT u.id, u.auth_id, u.full_name, u.phone, u.country, u.city, u.role, au.email
       FROM users u
       JOIN neon_auth.user au ON au.id = u.auth_id
       WHERE u.id = $1`,
      [req.user.id]
    );
    if (r.rows.length === 0) return res.status(404).json({ error: 'Profile not found' });
    res.json({ success: true, data: r.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/profile', async (req, res) => {
  try {
    const { full_name, phone, country, city } = req.body || {};
    const name = typeof full_name === 'string' ? full_name.trim() : '';
    const r = await query(
      `UPDATE users
       SET full_name = $1, phone = $2, country = $3, city = $4, updated_at = now()
       WHERE id = $5
       RETURNING id, auth_id, full_name, phone, country, city, role`,
      [
        name,
        typeof phone === 'string' ? phone.trim() : null,
        typeof country === 'string' ? country.trim() : null,
        typeof city === 'string' ? city.trim() : null,
        req.user.id,
      ]
    );
    if (r.rows.length === 0) return res.status(404).json({ error: 'Profile not found' });
    if (name && r.rows[0].auth_id) {
      await query('UPDATE neon_auth.user SET name = $1 WHERE id = $2', [name, r.rows[0].auth_id]).catch(() => {});
    }
    res.json({ success: true, data: { ...r.rows[0], email: req.user.email }, message: 'Profile saved successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Stats & Dashboard Analytics ---
router.get('/stats', async (req, res) => {
  try {
    const [
      interns,
      active,
      completed,
      applications,
      pending,
      approved,
      rejected,
      users,
      contact,
      unreadContact,
      messages,
      guests,
      certs,
      offers,
      revenue,
      trend,
      recentApps,
    ] = await Promise.all([
      query('SELECT count(*)::int AS c FROM interns'),
      query("SELECT count(*)::int AS c FROM interns WHERE status = 'active'"),
      query("SELECT count(*)::int AS c FROM interns WHERE status = 'completed'"),
      query('SELECT count(*)::int AS c FROM applications'),
      query("SELECT count(*)::int AS c FROM applications WHERE status = 'pending'"),
      query("SELECT count(*)::int AS c FROM applications WHERE status = 'approved'"),
      query("SELECT count(*)::int AS c FROM applications WHERE status = 'rejected'"),
      query("SELECT count(*)::int AS c FROM users WHERE role <> 'admin'"),
      query('SELECT count(*)::int AS c FROM contact_messages'),
      query('SELECT count(*)::int AS c FROM contact_messages WHERE is_read = false'),
      query("SELECT count(*)::int AS c FROM messages WHERE is_read = false AND sender_user_id <> (SELECT id FROM users WHERE role = 'admin' LIMIT 1)"),
      query("SELECT count(*)::int AS c FROM guest_messages WHERE sender = 'guest' AND is_read = false"),
      query("SELECT count(*)::int AS c FROM interns WHERE certificate_status IN ('issued','downloaded')"),
      query("SELECT count(*)::int AS c FROM interns WHERE offer_letter_status IN ('issued','downloaded')"),
      query("SELECT COALESCE(SUM(invoice_amount_pkr), 0)::int AS total FROM interns WHERE invoice_status = 'paid'"),
      query(`
        WITH days AS (
          SELECT generate_series(current_date - interval '6 days', current_date, interval '1 day')::date AS day
        )
        SELECT
          to_char(d.day, 'Mon DD') AS label,
          (SELECT count(*)::int FROM users u WHERE u.created_at::date = d.day) AS signups,
          (SELECT count(*)::int FROM applications a WHERE a.applied_at::date = d.day) AS apps
        FROM days d
        ORDER BY d.day ASC
      `),
      query(`
        SELECT a.id, a.type, a.status, a.applied_at,
               COALESCE(NULLIF(u.full_name, ''), au.email) AS applicant,
               COALESCE(t.title, c.title, 'Program') AS program_title
        FROM applications a
        JOIN users u ON u.id = a.user_id
        JOIN neon_auth.user au ON au.id = u.auth_id
        LEFT JOIN internship_tracks t ON t.id = a.track_id
        LEFT JOIN courses c ON c.id = a.course_id
        ORDER BY a.applied_at DESC
        LIMIT 6
      `),
    ]);

    res.json({
      success: true,
      data: {
        interns: interns.rows[0].c,
        activeInterns: active.rows[0].c,
        completedInterns: completed.rows[0].c,
        applications: applications.rows[0].c,
        pendingApplications: pending.rows[0].c,
        approvedApplications: approved.rows[0].c,
        rejectedApplications: rejected.rows[0].c,
        users: users.rows[0].c,
        contactMessages: contact.rows[0].c,
        unreadContact: unreadContact.rows[0].c,
        unreadMessages: messages.rows[0].c,
        unreadGuestMessages: guests.rows[0].c,
        certificatesIssued: certs.rows[0].c,
        offerLettersIssued: offers.rows[0].c,
        totalRevenuePkr: revenue.rows[0].total,
        trend7d: trend.rows,
        recentApplications: recentApps.rows,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Users ---
router.get('/users', async (req, res) => {
  try {
    const search = (req.query.search || '').trim();
    const role = (req.query.role || '').trim().toLowerCase();
    const status = (req.query.status || '').trim().toLowerCase();
    const params = [];
    const where = [];
    if (search) {
      params.push(`%${search}%`);
      const p = `$${params.length}`;
      where.push(`(u.full_name ILIKE ${p} OR au.email ILIKE ${p} OR COALESCE(u.phone,'') ILIKE ${p} OR COALESCE(u.city,'') ILIKE ${p} OR COALESCE(u.country,'') ILIKE ${p})`);
    }
    if (['student', 'mentor', 'admin'].includes(role)) {
      params.push(role);
      where.push(`u.role = $${params.length}`);
    }
    if (['active', 'disabled'].includes(status)) {
      params.push(status);
      where.push(`u.status = $${params.length}`);
    }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';

    const [listRes, summaryRes] = await Promise.all([
      query(
        `SELECT
           u.id, u.auth_id, COALESCE(NULLIF(u.full_name, ''), au.name, '') AS full_name,
           au.email, u.role, u.phone, u.country, u.city, u.status, u.created_at,
           i.student_id, i.status AS intern_status,
           (SELECT count(*)::int FROM applications a WHERE a.user_id = u.id) AS applications_count
         FROM users u
         JOIN neon_auth.user au ON au.id = u.auth_id
         LEFT JOIN interns i ON i.user_id = u.id
         ${whereSql}
         ORDER BY u.created_at DESC
         LIMIT 500`,
        params
      ),
      query(`
        SELECT
          count(*)::int AS total,
          count(*) FILTER (WHERE role = 'student')::int AS students,
          count(*) FILTER (WHERE role = 'mentor')::int AS mentors,
          count(*) FILTER (WHERE role = 'admin')::int AS admins,
          count(*) FILTER (WHERE status = 'active')::int AS active,
          count(*) FILTER (WHERE status = 'disabled')::int AS disabled
        FROM users
      `),
    ]);
    res.json({ success: true, data: listRes.rows, summary: summaryRes.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/users/:id/role', async (req, res) => {
  try {
    const { role } = req.body || {};
    if (!['student', 'mentor', 'admin'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
    if (req.params.id === req.user.id && role !== 'admin') {
      return res.status(400).json({ error: 'You cannot demote your own admin account' });
    }
    await query('UPDATE users SET role = $1, updated_at = now() WHERE id = $2', [role, req.params.id]);
    res.json({ success: true, message: `User role updated to ${role}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/users/:id/status', async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!['active', 'disabled'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
    if (req.params.id === req.user.id && status === 'disabled') {
      return res.status(400).json({ error: 'You cannot disable your own admin account' });
    }
    await query('UPDATE users SET status = $1, updated_at = now() WHERE id = $2', [status, req.params.id]);
    res.json({ success: true, message: `User account ${status}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Applications ---
router.get('/applications', async (req, res) => {
  try {
    const status = req.query.status || null;
    const base = `
      SELECT a.id, a.type, a.status, a.applied_at,
             u.full_name, au.email, u.phone, u.country,
             t.title AS track_title, c.title AS course_title
      FROM applications a
      JOIN users u ON u.id = a.user_id
      JOIN neon_auth.user au ON au.id = u.auth_id
      LEFT JOIN internship_tracks t ON t.id = a.track_id
      LEFT JOIN courses c ON c.id = a.course_id`;
    const where = status ? ' WHERE a.status = $1' : '';
    const r = await query(base + where + ' ORDER BY a.applied_at DESC', status ? [status] : []);
    res.json({ success: true, data: r.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/applications/:id/decide', async (req, res) => {
  const { action } = req.body || {};
  if (!['approve', 'reject'].includes(action)) return res.status(400).json({ error: 'Invalid action' });

  try {
    const app = (await query(
      `SELECT a.*, u.id AS user_id, u.full_name, au.email, u.phone, u.country,
              t.title AS track_title, c.title AS course_title
       FROM applications a
       JOIN users u ON u.id = a.user_id
       JOIN neon_auth.user au ON au.id = u.auth_id
       LEFT JOIN internship_tracks t ON t.id = a.track_id
       LEFT JOIN courses c ON c.id = a.course_id
       WHERE a.id = $1`,
      [req.params.id]
    )).rows[0];
    if (!app) return res.status(404).json({ error: 'Application not found' });

    const status = action === 'approve' ? 'approved' : 'rejected';
    await query('UPDATE applications SET status = $1, decided_at = now(), decided_by = $2 WHERE id = $3', [status, req.user.id, app.id]);

    if (action === 'approve' && app.type === 'internship') {
      const existing = await query('SELECT * FROM interns WHERE user_id = $1', [app.user_id]);
      if (existing.rows.length > 0) {
        return res.status(409).json({ error: 'This user already has an intern record' });
      }
      const startDate = new Date();
      startDate.setDate(startDate.getDate() + 1);
      const endDate = addDays(startDate, 28);
      const studentId = await nextStudentId(app.track_title);
      const cohort = 'Batch 01';

      const ins = await query(
        `INSERT INTO interns (user_id, application_id, track_id, student_id, cohort, mentor_name, status, start_date, end_date, next_milestone, offer_letter_status)
         VALUES ($1,$2,$3,$4,$5,'Vishal Rajpoot','active',$6,$7,'Complete your first project milestone','issued')
         RETURNING *`,
        [app.user_id, app.id, app.track_id, studentId, cohort, startDate.toISOString().slice(0, 10), endDate]
      );
      const intern = ins.rows[0];
      intern.full_name = app.full_name;
      intern.course = app.track_title;

      await seedProjects(intern.id, startDate.toISOString().slice(0, 10), endDate);
      const pdfPath = await issueOfferLetterPdf(intern);
      await query('UPDATE interns SET offer_letter_path = $1 WHERE id = $2', [pdfPath, intern.id]);
      await query(
        `INSERT INTO announcements (title, body, audience) VALUES ($1,$2,'interns')`,
        [`Welcome to ElevateDev, ${app.full_name.split(' ')[0]}!`,
         `Your internship offer letter has been issued. Login to your portal to download it and start your first project milestone. Your Student ID is ${studentId}.`]
      );
      res.json({ success: true, message: 'Intern approved. Offer letter issued.', studentId });
    } else {
      res.json({ success: true, message: `Application ${action}d` });
    }
  } catch (err) {
    console.error('[admin/decide]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// --- Interns ---
router.get('/interns', async (req, res) => {
  try {
    const search = `%${(req.query.search || '').trim()}%`;
    const r = await query(
      `SELECT i.*, au.email, u.full_name, u.phone, t.title AS track_title
       FROM interns i
       JOIN users u ON u.id = i.user_id
       JOIN neon_auth.user au ON au.id = u.auth_id
       LEFT JOIN internship_tracks t ON t.id = i.track_id
       WHERE u.full_name ILIKE $1 OR au.email ILIKE $1 OR i.student_id ILIKE $1
       ORDER BY i.created_at DESC LIMIT 500`,
      [search]
    );
    res.json({ success: true, data: r.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/interns/:id', async (req, res) => {
  try {
    const r = await query(
      `SELECT i.*, au.email, u.full_name, u.phone, u.country, t.title AS track_title
       FROM interns i JOIN users u ON u.id = i.user_id
       JOIN neon_auth.user au ON au.id = u.auth_id
       LEFT JOIN internship_tracks t ON t.id = i.track_id
       WHERE i.id = $1`,
      [req.params.id]
    );
    if (r.rows.length === 0) return res.status(404).json({ error: 'Not found' });
    const intern = r.rows[0];
    const [projects, checkpoints, notes, messages] = await Promise.all([
      query('SELECT * FROM intern_projects WHERE intern_id = $1 ORDER BY number', [intern.id]),
      query('SELECT * FROM intern_checkpoints WHERE intern_id = $1', [intern.id]),
      query('SELECT * FROM mentor_notes WHERE intern_id = $1 ORDER BY created_at DESC', [intern.id]),
      query('SELECT m.*, u.full_name AS sender_name FROM messages m JOIN users u ON u.id = m.sender_user_id WHERE m.intern_id = $1 ORDER BY m.created_at ASC', [intern.id]),
    ]);
    res.json({ success: true, data: { intern, projects: projects.rows, checkpoints: checkpoints.rows, notes: notes.rows, messages: messages.rows } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/interns/:id', async (req, res) => {
  try {
    const allowed = ['status', 'student_id', 'cohort', 'mentor_name', 'start_date', 'end_date', 'progress_percent', 'next_milestone', 'linkedin_url', 'portfolio_url', 'github_url', 'dataset_url', 'invoice_status', 'invoice_amount_pkr', 'identity_verified'];
    const sets = [];
    const vals = [];
    for (const [key, value] of Object.entries(req.body || {})) {
      if (allowed.includes(key)) {
        vals.push(value);
        sets.push(`${key} = $${vals.length}`);
      }
    }
    if (sets.length === 0) return res.status(400).json({ error: 'No valid fields' });
    vals.push(req.params.id);
    await query(`UPDATE interns SET ${sets.join(', ')}, updated_at = now() WHERE id = $${vals.length}`, vals);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Checkpoints / notes ---
router.post('/interns/:id/checkpoint', async (req, res) => {
  try {
    const { key, label, is_done } = req.body || {};
    if (!key || !label) return res.status(400).json({ error: 'key and label required' });
    await query(
      `INSERT INTO intern_checkpoints (intern_id, key, label, is_done, done_at)
       VALUES ($1,$2,$3,$4, CASE WHEN $4 THEN now() ELSE NULL END)
       ON CONFLICT (intern_id, key) DO UPDATE SET label = EXCLUDED.label, is_done = EXCLUDED.is_done, done_at = CASE WHEN EXCLUDED.is_done THEN now() ELSE NULL END`,
      [req.params.id, key, label, Boolean(is_done)]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/interns/:id/notes', async (req, res) => {
  try {
    const { note } = req.body || {};
    if (!note?.trim()) return res.status(400).json({ error: 'Note is required' });
    await query('INSERT INTO mentor_notes (intern_id, note, created_by) VALUES ($1,$2,$3)', [req.params.id, note.trim(), req.user.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Announcements / resources ---
router.post('/announcements', async (req, res) => {
  try {
    const { title, body, audience } = req.body || {};
    if (!title?.trim()) return res.status(400).json({ error: 'Title required' });
    await query('INSERT INTO announcements (title, body, audience, created_by) VALUES ($1,$2,$3,$4)', [title.trim(), body || '', audience || 'all', req.user.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/resources', async (req, res) => {
  try {
    const { title, url } = req.body || {};
    if (!title?.trim()) return res.status(400).json({ error: 'Title required' });
    await query('INSERT INTO resources (title, url, created_by) VALUES ($1,$2,$3)', [title.trim(), url || '', req.user.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Contact messages ---
router.get('/contact-messages', async (req, res) => {
  try {
    const r = await query('SELECT * FROM contact_messages ORDER BY created_at DESC');
    res.json({ success: true, data: r.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/contact-messages/:id/read', async (req, res) => {
  try {
    await query('UPDATE contact_messages SET is_read = true WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Unified Admin Chat Threads (Guests + Interns) ---
router.get('/chat/threads', async (req, res) => {
  try {
    const [guestsRes, internsRes] = await Promise.all([
      query(`
        SELECT
          lower(email) AS email,
          COALESCE(MAX(NULLIF(domain, '')), '') AS domain,
          count(*)::int AS total,
          MAX(created_at) AS last_message,
          (ARRAY_AGG(body ORDER BY created_at DESC))[1] AS last_body,
          count(*) FILTER (WHERE sender = 'guest' AND is_read = false)::int AS unread_count
        FROM guest_messages
        GROUP BY lower(email)
        ORDER BY last_message DESC
      `),
      query(`
        SELECT
          i.id AS intern_id,
          COALESCE(NULLIF(u.full_name, ''), au.email) AS full_name,
          au.email,
          COALESCE(t.title, 'Internship') AS track_title,
          count(m.id)::int AS total,
          MAX(m.created_at) AS last_message,
          (ARRAY_AGG(m.body ORDER BY m.created_at DESC) FILTER (WHERE m.id IS NOT NULL))[1] AS last_body,
          count(m.id) FILTER (WHERE m.is_read = false AND m.sender_user_id = i.user_id)::int AS unread_count
        FROM interns i
        JOIN users u ON u.id = i.user_id
        JOIN neon_auth.user au ON au.id = u.auth_id
        LEFT JOIN internship_tracks t ON t.id = i.track_id
        LEFT JOIN messages m ON m.intern_id = i.id
        GROUP BY i.id, u.full_name, au.email, t.title
        ORDER BY MAX(m.created_at) DESC NULLS LAST, i.created_at DESC
      `),
    ]);
    res.json({ success: true, data: { guests: guestsRes.rows, interns: internsRes.rows } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/chat/intern/:internId', async (req, res) => {
  try {
    const { internId } = req.params;
    const r = await query(
      `SELECT m.*, COALESCE(NULLIF(u.full_name, ''), 'User') AS sender_name, u.role AS sender_role
       FROM messages m
       JOIN users u ON u.id = m.sender_user_id
       WHERE m.intern_id = $1
       ORDER BY m.created_at ASC`,
      [internId]
    );
    await query(
      `UPDATE messages SET is_read = true
       WHERE intern_id = $1 AND sender_user_id <> $2 AND is_read = false`,
      [internId, req.user.id]
    ).catch(() => {});
    res.json({ success: true, data: r.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Intern chat (admin replies) ---
router.post('/messages', async (req, res) => {
  try {
    const { internId, body } = req.body || {};
    if (!internId || !body?.trim()) return res.status(400).json({ error: 'internId and body required' });
    const ins = await query(
      'INSERT INTO messages (intern_id, sender_user_id, body) VALUES ($1,$2,$3) RETURNING *',
      [internId, req.user.id, body.trim()]
    );
    res.json({ success: true, data: ins.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/guest-messages', async (req, res) => {
  try {
    const r = await query(`
      SELECT email, domain, count(*)::int AS total,
             max(created_at) AS last_message,
             bool_or(sender = 'guest' AND NOT is_read) AS has_unread
      FROM guest_messages GROUP BY email, domain ORDER BY last_message DESC`);
    res.json({ success: true, data: r.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/guest-messages/:email', async (req, res) => {
  try {
    const em = req.params.email.toLowerCase();
    const r = await query('SELECT * FROM guest_messages WHERE lower(email) = $1 ORDER BY created_at ASC', [em]);
    await query(
      `UPDATE guest_messages SET is_read = true WHERE lower(email) = $1 AND sender = 'guest' AND is_read = false`,
      [em]
    ).catch(() => {});
    res.json({ success: true, data: r.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/guest-messages', async (req, res) => {
  try {
    const { email, body } = req.body || {};
    if (!email?.trim() || !body?.trim()) return res.status(400).json({ error: 'email and body required' });
    const ins = await query(
      "INSERT INTO guest_messages (email, sender, body) VALUES ($1, 'support', $2) RETURNING *",
      [email.trim().toLowerCase(), body.trim()]
    );
    res.json({ success: true, data: ins.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Documents ---
router.post('/interns/:id/offer-letter', async (req, res) => {
  try {
    const intern = (await query(
      `SELECT i.*, u.full_name, t.title AS course FROM interns i JOIN users u ON u.id = i.user_id
       LEFT JOIN internship_tracks t ON t.id = i.track_id WHERE i.id = $1`,
      [req.params.id]
    )).rows[0];
    if (!intern) return res.status(404).json({ error: 'Intern not found' });
    const pdfPath = await issueOfferLetterPdf(intern);
    await query('UPDATE interns SET offer_letter_status = $1, offer_letter_path = $2, offer_letter_issued_at = now() WHERE id = $3', ['issued', pdfPath, intern.id]);
    res.json({ success: true, message: 'Offer letter issued', url: pdfPath });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/interns/:id/certificate', async (req, res) => {
  try {
    const intern = (await query(
      `SELECT i.*, u.full_name, t.title AS course FROM interns i JOIN users u ON u.id = i.user_id
       LEFT JOIN internship_tracks t ON t.id = i.track_id WHERE i.id = $1`,
      [req.params.id]
    )).rows[0];
    if (!intern) return res.status(404).json({ error: 'Intern not found' });
    if (!intern.student_id) return res.status(400).json({ error: 'Assign a Student ID first' });

    const end = new Date(intern.end_date);
    const issueDate = new Date(end.getTime() + 24 * 60 * 60 * 1000);
    const certId = intern.student_id;
    const pdf = await generateCertificatePDF({
      fullName: intern.full_name,
      course: intern.course || 'Internship Program',
      studentId: certId,
      issueDate: issueDate.toLocaleDateString('en-GB'),
      certificateId: certId,
    });
    const p = join(DATA_DIR, `cert-${intern.id}.pdf`);
    writeFileSync(p, pdf);
    await query(
      `UPDATE interns SET certificate_status = $1, certificate_path = $2, certificate_issued_at = now() WHERE id = $3`,
      ['issued', `/api/files/cert-${intern.id}.pdf`, intern.id]
    );
    res.json({ success: true, message: 'Certificate issued' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/interns/:id/lor', async (req, res) => {
  try {
    const intern = (await query(
      `SELECT i.*, u.full_name, t.title AS course FROM interns i JOIN users u ON u.id = i.user_id
       LEFT JOIN internship_tracks t ON t.id = i.track_id WHERE i.id = $1`,
      [req.params.id]
    )).rows[0];
    if (!intern) return res.status(404).json({ error: 'Intern not found' });
    const pdf = await generateLORPDF({
      fullName: intern.full_name,
      course: intern.course || 'Internship Program',
      startDate: intern.start_date.toISOString().slice(0, 10),
      endDate: intern.end_date.toISOString().slice(0, 10),
    });
    const p = join(DATA_DIR, `lor-${intern.id}.pdf`);
    writeFileSync(p, pdf);
    await query('UPDATE interns SET lor_status = $1, lor_path = $2 WHERE id = $3', ['issued', `/api/files/lor-${intern.id}.pdf`, intern.id]);
    res.json({ success: true, message: 'LOR issued' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/interns/:id/invoice', async (req, res) => {
  try {
    const intern = (await query(
      `SELECT i.*, u.full_name, t.title AS course FROM interns i JOIN users u ON u.id = i.user_id
       LEFT JOIN internship_tracks t ON t.id = i.track_id WHERE i.id = $1`,
      [req.params.id]
    )).rows[0];
    if (!intern) return res.status(404).json({ error: 'Intern not found' });
    const amount = req.body?.amountPkr || intern.invoice_amount_pkr || 0;
    const pdf = await generateInvoicePDF({
      fullName: intern.full_name,
      course: intern.course || 'Internship Program',
      amountPkr: amount,
      invoiceNo: `INV-${intern.id.slice(0, 8).toUpperCase()}`,
    });
    const p = join(DATA_DIR, `invoice-${intern.id}.pdf`);
    writeFileSync(p, pdf);
    await query(
      'UPDATE interns SET invoice_status = $1, invoice_amount_pkr = $2, invoice_path = $3, invoice_paid_at = now() WHERE id = $4',
      ['paid', amount, `/api/files/invoice-${intern.id}.pdf`, intern.id]
    );
    res.json({ success: true, message: 'Invoice marked as paid' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// Catalog content management (internship tracks + courses)
// Admin-only. Public site reads this via GET /api/catalogs.
// ============================================================
const contentOnly = Router();
contentOnly.use(requireRole('admin'));

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'untitled';
}

function toInt(value) {
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? null : n;
}

// --- Internship tracks ---
contentOnly.get('/tracks', async (req, res) => {
  try {
    const r = await query('SELECT * FROM internship_tracks ORDER BY category, title');
    res.json({ success: true, data: r.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

contentOnly.post('/tracks', async (req, res) => {
  try {
    const { title, slug, category, description, image, is_active } = req.body || {};
    if (!title?.trim()) return res.status(400).json({ error: 'Title is required' });
    const ins = await query(
      `INSERT INTO internship_tracks (title, slug, category, description, image, is_active)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [title.trim(), slugify(slug || title), category?.trim() || 'General', description || '', image || '', is_active === false ? false : true]
    );
    res.json({ success: true, data: ins.rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'A track with this title/slug already exists' });
    res.status(500).json({ error: err.message });
  }
});

contentOnly.put('/tracks/:id', async (req, res) => {
  try {
    const fields = ['title', 'slug', 'category', 'description', 'image', 'is_active'];
    const sets = [];
    const vals = [];
    for (const f of fields) {
      if (req.body && Object.prototype.hasOwnProperty.call(req.body, f)) {
        if (f === 'title' && !String(req.body[f]).trim()) return res.status(400).json({ error: 'Title cannot be empty' });
        vals.push(req.body[f]);
        sets.push(`${f} = $${vals.length}`);
      }
    }
    if (!sets.length) return res.status(400).json({ error: 'No valid fields' });
    vals.push(req.params.id);
    const r = await query(`UPDATE internship_tracks SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING *`, vals);
    if (r.rows.length === 0) return res.status(404).json({ error: 'Track not found' });
    res.json({ success: true, data: r.rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'A track with this title/slug already exists' });
    res.status(500).json({ error: err.message });
  }
});

contentOnly.delete('/tracks/:id', async (req, res) => {
  try {
    const r = await query('DELETE FROM internship_tracks WHERE id = $1 RETURNING *', [req.params.id]);
    if (r.rows.length === 0) return res.status(404).json({ error: 'Track not found' });
    res.json({ success: true, message: 'Track deleted' });
  } catch (err) {
    if (err.code === '23503') {
      await query('UPDATE internship_tracks SET is_active = false WHERE id = $1', [req.params.id]);
      return res.json({ success: true, message: 'Track is in use, hidden from the site instead' });
    }
    res.status(500).json({ error: err.message });
  }
});

// --- Training courses ---
contentOnly.get('/courses', async (req, res) => {
  try {
    const r = await query('SELECT * FROM courses ORDER BY category, title');
    res.json({ success: true, data: r.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

contentOnly.post('/courses', async (req, res) => {
  try {
    const { title, slug, category, description, image, duration_weeks, price_pkr, original_price_pkr, is_active } = req.body || {};
    if (!title?.trim()) return res.status(400).json({ error: 'Title is required' });
    const ins = await query(
      `INSERT INTO courses (title, slug, category, description, image, duration_weeks, price_pkr, original_price_pkr, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [title.trim(), slugify(slug || title), category?.trim() || 'General', description || '', image || '',
       toInt(duration_weeks), toInt(price_pkr) ?? 0, toInt(original_price_pkr) ?? 0, is_active === false ? false : true]
    );
    res.json({ success: true, data: ins.rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'A course with this title/slug already exists' });
    res.status(500).json({ error: err.message });
  }
});

contentOnly.put('/courses/:id', async (req, res) => {
  try {
    const fields = ['title', 'slug', 'category', 'description', 'image', 'duration_weeks', 'price_pkr', 'original_price_pkr', 'is_active'];
    const sets = [];
    const vals = [];
    for (const f of fields) {
      if (req.body && Object.prototype.hasOwnProperty.call(req.body, f)) {
        if (f === 'title' && !String(req.body[f]).trim()) return res.status(400).json({ error: 'Title cannot be empty' });
        if (f === 'duration_weeks') {
          vals.push(toInt(req.body[f]));
        } else if (f === 'price_pkr' || f === 'original_price_pkr') {
          vals.push(toInt(req.body[f]) ?? 0);
        } else {
          vals.push(req.body[f]);
        }
        sets.push(`${f} = $${vals.length}`);
      }
    }
    if (!sets.length) return res.status(400).json({ error: 'No valid fields' });
    vals.push(req.params.id);
    const r = await query(`UPDATE courses SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING *`, vals);
    if (r.rows.length === 0) return res.status(404).json({ error: 'Course not found' });
    res.json({ success: true, data: r.rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'A course with this title/slug already exists' });
    res.status(500).json({ error: err.message });
  }
});

contentOnly.delete('/courses/:id', async (req, res) => {
  try {
    const r = await query('DELETE FROM courses WHERE id = $1 RETURNING *', [req.params.id]);
    if (r.rows.length === 0) return res.status(404).json({ error: 'Course not found' });
    res.json({ success: true, message: 'Course deleted' });
  } catch (err) {
    if (err.code === '23503') {
      await query('UPDATE courses SET is_active = false WHERE id = $1', [req.params.id]);
      return res.json({ success: true, message: 'Course is in use, hidden from the site instead' });
    }
    res.status(500).json({ error: err.message });
  }
});

// --- Verifications / Certificates Management ---
contentOnly.get('/verifications', async (req, res) => {
  try {
    await ensureVerificationsTable();
    const search = (req.query.search || '').trim();
    const status = (req.query.status || '').trim().toLowerCase();
    const params = [];
    const where = [];
    if (search) {
      params.push(`%${search}%`);
      const p = `$${params.length}`;
      where.push(`(certificate_id ILIKE ${p} OR full_name ILIKE ${p} OR email ILIKE ${p} OR program ILIKE ${p})`);
    }
    if (['valid', 'pending', 'revoked'].includes(status)) {
      params.push(status);
      where.push(`status = $${params.length}`);
    }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const [listRes, summaryRes] = await Promise.all([
      query(`SELECT * FROM verified_certificates ${whereSql} ORDER BY created_at DESC LIMIT 500`, params),
      query(`
        SELECT
          count(*)::int AS total,
          count(*) FILTER (WHERE status = 'valid')::int AS valid,
          count(*) FILTER (WHERE status = 'pending')::int AS pending,
          count(*) FILTER (WHERE status = 'revoked')::int AS revoked,
          COALESCE(SUM(verify_count), 0)::int AS lookups
        FROM verified_certificates
      `),
    ]);
    res.json({ success: true, data: listRes.rows, summary: summaryRes.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

contentOnly.post('/verifications', async (req, res) => {
  try {
    await ensureVerificationsTable();
    const { certificate_id, full_name, email, program, program_type, start_date, end_date, issue_date, status, notes } = req.body || {};
    if (!full_name?.trim() || !program?.trim()) {
      return res.status(400).json({ error: 'Full name and program are required' });
    }
    const type = program_type === 'training' ? 'training' : 'internship';
    const certId = (certificate_id || '').trim().toUpperCase() || await generateNextCertificateId(type);
    const st = ['valid', 'pending', 'revoked'].includes(status) ? status : 'valid';
    const ins = await query(
      `INSERT INTO verified_certificates
        (certificate_id, full_name, email, program, program_type, start_date, end_date, issue_date, status, notes, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::date, current_date),$9,$10,$11)
       RETURNING *`,
      [
        certId,
        full_name.trim(),
        (email || '').trim().toLowerCase(),
        program.trim(),
        type,
        start_date || null,
        end_date || null,
        issue_date || null,
        st,
        (notes || '').trim(),
        req.user.id,
      ]
    );
    res.json({ success: true, data: ins.rows[0], message: `Certificate ${certId} issued` });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'A certificate with this ID already exists' });
    res.status(500).json({ error: err.message });
  }
});

contentOnly.put('/verifications/:id', async (req, res) => {
  try {
    await ensureVerificationsTable();
    const { certificate_id, full_name, email, program, program_type, start_date, end_date, issue_date, status, notes } = req.body || {};
    if (!full_name?.trim() || !program?.trim()) {
      return res.status(400).json({ error: 'Full name and program are required' });
    }
    const type = program_type === 'training' ? 'training' : 'internship';
    const st = ['valid', 'pending', 'revoked'].includes(status) ? status : 'valid';
    const r = await query(
      `UPDATE verified_certificates
       SET certificate_id = COALESCE(NULLIF($1, ''), certificate_id),
           full_name = $2,
           email = $3,
           program = $4,
           program_type = $5,
           start_date = $6,
           end_date = $7,
           issue_date = COALESCE($8::date, issue_date),
           status = $9,
           notes = $10,
           updated_at = now()
       WHERE id = $11
       RETURNING *`,
      [
        (certificate_id || '').trim().toUpperCase(),
        full_name.trim(),
        (email || '').trim().toLowerCase(),
        program.trim(),
        type,
        start_date || null,
        end_date || null,
        issue_date || null,
        st,
        (notes || '').trim(),
        req.params.id,
      ]
    );
    if (r.rows.length === 0) return res.status(404).json({ error: 'Certificate not found' });
    res.json({ success: true, data: r.rows[0], message: 'Certificate updated' });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'A certificate with this ID already exists' });
    res.status(500).json({ error: err.message });
  }
});

contentOnly.patch('/verifications/:id/status', async (req, res) => {
  try {
    await ensureVerificationsTable();
    const { status } = req.body || {};
    if (!['valid', 'pending', 'revoked'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const r = await query(
      `UPDATE verified_certificates SET status = $1, updated_at = now() WHERE id = $2 RETURNING *`,
      [status, req.params.id]
    );
    if (r.rows.length === 0) return res.status(404).json({ error: 'Certificate not found' });
    res.json({ success: true, data: r.rows[0], message: `Certificate marked as ${status}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

contentOnly.delete('/verifications/:id', async (req, res) => {
  try {
    await ensureVerificationsTable();
    const r = await query('DELETE FROM verified_certificates WHERE id = $1 RETURNING *', [req.params.id]);
    if (r.rows.length === 0) return res.status(404).json({ error: 'Certificate not found' });
    res.json({ success: true, message: 'Certificate deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Site Pages content (About Us, Our Team, Contact Us, Privacy Policy) ---
contentOnly.get('/pages', async (req, res) => {
  try {
    const pages = await getAllPages();
    res.json({ success: true, data: pages });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

contentOnly.put('/pages/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase();
    if (!VALID_PAGE_SLUGS.includes(slug)) {
      return res.status(400).json({ error: 'Invalid page section' });
    }
    const saved = await savePage(slug, req.body || {});
    res.json({ success: true, data: saved, message: 'Page updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.use(contentOnly);

export default router;
