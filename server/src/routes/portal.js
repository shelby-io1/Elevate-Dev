import { Router } from 'express';
import { query } from '../config/db.js';
import { authRequired } from '../middleware/auth.js';
import {
  generateCertificatePDF,
  generateOfferLetterPDF,
  generateLORPDF,
  generateInvoicePDF,
} from '../services/pdf.js';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR, ensureDataDir } from '../config/paths.js';

const router = Router();

function fmtDate(d) {
  if (!d) return null;
  const date = new Date(d);
  if (isNaN(date.getTime())) return String(d);
  return date.toISOString();
}

function daysBetween(a, b) {
  return Math.floor((new Date(b) - new Date(a)) / (1000 * 60 * 60 * 24));
}

function buildProjects(intern, projectRows, today) {
  const daysElapsed = daysBetween(intern.start_date, today);
  const unlockedCount = Math.min(4, Math.floor(daysElapsed / 5) + 1);
  const projects = [];
  for (let i = 1; i <= 4; i++) {
    const row = projectRows.find((p) => p.number === i) || {};
    const unlockDay = (i - 1) * 5;
    const due = i < 4
      ? new Date(new Date(intern.start_date).getTime() + (unlockDay + 7) * 24 * 60 * 60 * 1000)
      : new Date(intern.end_date);
    const locked = daysElapsed < unlockDay;
    const status = row.status && !locked ? row.status : locked ? 'locked' : 'in_progress';
    projects.push({
      number: i,
      title: row.title || `Project ${i}`,
      description: row.description || '',
      dueDate: fmtDate(due),
      status: locked ? 'locked' : status || 'in_progress',
      submissionUrl: row.submission_url || '',
      startedAt: fmtDate(row.started_at),
      completedAt: fmtDate(row.completed_at),
      unlockDay,
    });
  }
  return projects;
}

function buildCheckpoints(intern, flags, today) {
  const daysElapsed = daysBetween(intern.start_date, today);
  const unlockedCount = Math.min(4, Math.floor(daysElapsed / 5) + 1);
  const list = [
    { key: 'offer', label: 'Downloaded offer letter', done: flags.offerDownloaded },
  ];
  for (let i = 1; i <= unlockedCount; i++) {
    list.push({ key: `p${i}-started`, label: `Project ${i}: Started`, done: flags[`p${i}-started`] });
    list.push({ key: `p${i}-finished`, label: `Project ${i}: Finished`, done: flags[`p${i}-finished`] });
    list.push({ key: `p${i}-github`, label: `Project ${i}: GitHub published`, done: flags[`p${i}-github`] });
    list.push({ key: `p${i}-linkedin`, label: `Project ${i}: LinkedIn post`, done: flags[`p${i}-linkedin`] });
  }
  if (daysElapsed >= 20) list.push({ key: 'portfolio', label: 'Portfolio built & submitted', done: flags.portfolio });
  if (daysElapsed >= 25) list.push({ key: 'identity', label: 'Identity verification completed', done: flags.identityVerified });
  if (daysElapsed >= 28) list.push({ key: 'evaluation', label: 'Final evaluation completed', done: flags.evaluation });
  list.push({ key: 'certificate', label: 'Certificate issued', done: intern.certificate_status !== 'pending' });
  return list;
}

async function buildDashboard(intern) {
  const [trackRes, projectsRes, checkpointsRes, notesRes, annRes, resRes, offerRes, certRes, lorRes] =
    await Promise.all([
      query('SELECT * FROM internship_tracks WHERE id = $1', [intern.track_id]),
      query('SELECT * FROM intern_projects WHERE intern_id = $1 ORDER BY number', [intern.id]),
      query('SELECT * FROM intern_checkpoints WHERE intern_id = $1', [intern.id]),
      query('SELECT * FROM mentor_notes WHERE intern_id = $1 ORDER BY created_at DESC', [intern.id]),
      query('SELECT * FROM announcements WHERE audience IN (\'all\',\'interns\') ORDER BY created_at DESC', []),
      query('SELECT * FROM resources WHERE intern_id IS NULL OR intern_id = $1 ORDER BY created_at DESC', [intern.id]),
      query('SELECT * FROM offer_letters WHERE intern_id = $1 ORDER BY created_at DESC LIMIT 1', [intern.id]),
      query('SELECT * FROM certificates WHERE intern_id = $1 ORDER BY created_at DESC LIMIT 1', [intern.id]),
      query('SELECT * FROM lor_documents WHERE intern_id = $1 ORDER BY created_at DESC LIMIT 1', [intern.id]),
    ]);

  const today = new Date();
  const track = trackRes.rows[0];
  const projectRows = projectsRes.rows;
  const checkpointsRows = checkpointsRes.rows;

  const flags = {};
  for (const c of checkpointsRows) flags[c.key] = c.is_done;

  const now = new Date();
  const daysElapsed = daysBetween(intern.start_date, now);
  const end = new Date(intern.end_date);
  const issueDate = new Date(end.getTime() + 24 * 60 * 60 * 1000);

  // certificate status logic (server-side gating)
  let certificateStatus;
  let certificateUrl = null;
  if (intern.certificate_status === 'issued' || intern.certificate_status === 'downloaded') {
    certificateStatus = 'available';
    certificateUrl = `/api/portal/certificate`;
  } else if (!intern.student_id) {
    certificateStatus = daysElapsed > 13 ? 'submit-needed' : 'pending';
  } else if (now < issueDate) {
    certificateStatus = 'locked';
  } else {
    certificateStatus = 'available';
    certificateUrl = `/api/portal/certificate`;
  }

  let lorStatus;
  if (intern.lor_status === 'issued') lorStatus = 'issued';
  else if (!intern.student_id) lorStatus = 'pending';
  else if (now < issueDate) lorStatus = 'locked';
  else {
    lorStatus = 'available';
  }

  const projects = buildProjects(intern, projectRows, today);
  const progress = intern.progress_percent ?? Math.min(100, Math.max(0, Math.round((daysElapsed / Math.max(1, daysBetween(intern.start_date, intern.end_date))) * 100)));

  const checkpoints = buildCheckpoints(intern, flags, today);

  const data = {
    fullName: intern.full_name ?? '',
    firstName: (intern.full_name || '').split(' ')[0] ?? '',
    lastName: (intern.full_name || '').split(' ').slice(1).join(' ') ?? '',
    email: intern.email ?? '',
    domain: track?.title || 'Internship Program',
    track: track?.title || 'Internship Program',
    cohort: intern.cohort,
    mentor: intern.mentor_name,
    status: intern.status,
    studentId: intern.student_id || '',
    certificateId: intern.student_id || '',
    startDate: fmtDate(intern.start_date),
    endDate: fmtDate(intern.end_date),
    progressPercent: progress,
    progress: progress,
    nextMilestone: intern.next_milestone || 'Complete your current project milestone',
    announcements: annRes.rows.map((a) => ({ title: a.title, body: a.body, createdAt: fmtDate(a.created_at) })),
    resources: resRes.rows.map((r) => ({ title: r.title, url: r.url })),
    checkpoints,
    mentorNotes: notesRes.rows.map((n) => ({ note: n.note, createdAt: fmtDate(n.created_at), author: n.created_by })),
    invoiceStatus: intern.invoice_status,
    invoice: { amountPkr: intern.invoice_amount_pkr || 0, status: intern.invoice_status },
    invoiceUrl: intern.invoice_status === 'paid' && intern.invoice_path ? `/api/portal/invoice` : null,
    projects,
    project1: projects[0]?.submissionUrl || '',
    project2: projects[1]?.submissionUrl || '',
    project3: projects[2]?.submissionUrl || '',
    project4: projects[3]?.submissionUrl || '',
    dataset: intern.dataset_url || '',
    offerLetterUrl: intern.offer_letter_status !== 'pending' ? `/api/portal/offer-letter` : null,
    offerLetterStatus: intern.offer_letter_status,
    offerLetterDownloaded: flags.offerDownloaded || intern.offer_letter_status === 'downloaded',
    certificate: { status: certificateStatus, downloadUrl: certificateUrl },
    certificateStatus,
    lorStatus,
    lorUrl: lorStatus === 'available' || lorStatus === 'issued' ? `/api/portal/lor` : null,
    identityVerified: intern.identity_verified,
  };
  return data;
}

// --- Dashboard ---
router.get('/dashboard', authRequired, async (req, res) => {
  try {
    const r = await query(
      `SELECT i.*, au.email, u.full_name
       FROM interns i JOIN users u ON u.id = i.user_id
       JOIN neon_auth.user au ON au.id = u.auth_id
       WHERE i.user_id = $1`,
      [req.user.id]
    );
    if (r.rows.length === 0) {
      const appRes = await query(
        `SELECT a.status, t.title AS track_title
         FROM applications a
         LEFT JOIN internship_tracks t ON t.id = a.track_id
         WHERE a.user_id = $1
         ORDER BY a.applied_at DESC
         LIMIT 1`,
        [req.user.id]
      );
      const latest = appRes.rows[0] || null;
      const applicationStatus = latest ? latest.status : 'none';
      const trackLabel = latest?.track_title || 'your internship';
      let message = 'No approved internship found for this account yet. Please apply for a course first.';
      if (applicationStatus === 'pending') {
        message = `Your application for "${trackLabel}" is pending admin approval. You can access the Intern Portal once an admin verifies and approves your payment.`;
      } else if (applicationStatus === 'rejected') {
        message = `Your application for "${trackLabel}" was not approved. Please re-apply with valid payment proof or contact support.`;
      }
      return res.json({
        success: true,
        data: null,
        applicationStatus,
        applicationTrack: latest?.track_title || null,
        message,
      });
    }
    const intern = r.rows[0];
    const data = await buildDashboard(intern);
    res.json({ success: true, data });
  } catch (err) {
    console.error('[portal/dashboard]', err.message);
    res.status(500).json({ success: false, error: 'Dashboard error' });
  }
});

// --- Intern record (for verification page helpers) ---
router.get('/intern', authRequired, async (req, res) => {
  try {
    const r = await query('SELECT * FROM interns WHERE user_id = $1', [req.user.id]);
    res.json({ success: true, data: r.rows[0] || null });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// --- Chat messages ---
router.get('/messages', authRequired, async (req, res) => {
  try {
    const r = await query('SELECT * FROM interns WHERE user_id = $1', [req.user.id]);
    if (r.rows.length === 0) return res.json({ success: true, data: [] });
    const internId = r.rows[0].id;
    const m = await query(
      'SELECT * FROM messages WHERE intern_id = $1 ORDER BY created_at ASC',
      [internId]
    );
    res.json({ success: true, data: m.rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/messages', authRequired, async (req, res) => {
  try {
    const { body, image, imageMimeType } = req.body || {};
    if (!body?.trim() && !image) return res.status(400).json({ error: 'Message is empty' });
    const r = await query('SELECT * FROM interns WHERE user_id = $1', [req.user.id]);
    if (r.rows.length === 0) return res.status(404).json({ error: 'No intern record' });
    const internId = r.rows[0].id;

    let imageUrl = null;
    let mime = null;
    if (image) {
      const buf = Buffer.from(image, 'base64');
      ensureDataDir();
      const name = `chat-${Date.now()}.${(imageMimeType || 'image/png').split('/')[1] || 'png'}`;
      const filePath = join(DATA_DIR, name);
      writeFileSync(filePath, buf);
      imageUrl = `/api/files/${name}`;
      mime = imageMimeType || 'image/png';
    }

    const ins = await query(
      `INSERT INTO messages (intern_id, sender_user_id, body, image_url, mime_type)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [internId, req.user.id, body?.trim() || '', imageUrl, mime]
    );
    res.json({ success: true, data: ins.rows[0] });
  } catch (err) {
    console.error('[portal/messages]', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/messages/read', authRequired, async (req, res) => {
  try {
    const r = await query('SELECT * FROM interns WHERE user_id = $1', [req.user.id]);
    if (r.rows.length === 0) return res.json({ success: true });
    const internId = r.rows[0].id;
    await query(
      `UPDATE messages SET is_read = true
       WHERE intern_id = $1 AND sender_user_id <> $2`,
      [internId, req.user.id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// --- Document downloads ---
async function servePdf(res, buffer, filename) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
}

router.get('/certificate', authRequired, async (req, res) => {
  try {
    const r = await query(
      `SELECT i.*, au.email, u.full_name, t.title AS course
       FROM interns i JOIN users u ON u.id = i.user_id
       JOIN neon_auth.user au ON au.id = u.auth_id
       LEFT JOIN internship_tracks t ON t.id = i.track_id
       WHERE i.user_id = $1`,
      [req.user.id]
    );
    const intern = r.rows[0];
    if (!intern) return res.status(404).json({ error: 'No intern record' });
    if (!intern.student_id) return res.status(403).json({ error: 'Certificate not available yet' });

    const end = new Date(intern.end_date);
    const issueDate = new Date(end.getTime() + 24 * 60 * 60 * 1000);
    if (new Date() < issueDate) return res.status(403).json({ error: 'Certificate unlocks after your program end date' });

    const certId = intern.student_id;
    const pdf = await generateCertificatePDF({
      fullName: intern.full_name,
      course: intern.course || 'Internship Program',
      studentId: certId,
      issueDate: issueDate.toLocaleDateString('en-GB'),
      certificateId: certId,
    });

    if (intern.certificate_status === 'pending') {
      ensureDataDir();
      const p = join(DATA_DIR, `cert-${intern.id}.pdf`);
      writeFileSync(p, pdf);
      await query('UPDATE interns SET certificate_status = $1, certificate_path = $2, certificate_issued_at = now() WHERE id = $3', ['issued', `/api/files/cert-${intern.id}.pdf`, intern.id]);
    }
    await servePdf(res, pdf, `ElevateDev-Certificate-${certId}.pdf`);
  } catch (err) {
    console.error('[certificate]', err.message);
    res.status(500).json({ error: 'Certificate generation failed' });
  }
});

router.get('/offer-letter', authRequired, async (req, res) => {
  try {
    const r = await query(
      `SELECT i.*, au.email, u.full_name, t.title AS course
       FROM interns i JOIN users u ON u.id = i.user_id
       JOIN neon_auth.user au ON au.id = u.auth_id
       LEFT JOIN internship_tracks t ON t.id = i.track_id
       WHERE i.user_id = $1`,
      [req.user.id]
    );
    const intern = r.rows[0];
    if (!intern) return res.status(404).json({ error: 'No intern record' });
    if (intern.offer_letter_status === 'pending') {
      return res.status(403).json({ error: 'Offer letter has not been issued yet' });
    }
    const pdf = await generateOfferLetterPDF({
      fullName: intern.full_name,
      course: intern.course || 'Internship Program',
      startDate: intern.start_date.toISOString().slice(0, 10),
      endDate: intern.end_date.toISOString().slice(0, 10),
      cohort: intern.cohort,
    });
    await query('UPDATE interns SET offer_letter_status = $1 WHERE id = $2', ['downloaded', intern.id]);
    await servePdf(res, pdf, `ElevateDev-Offer-Letter-${intern.full_name.split(' ')[0]}.pdf`);
  } catch (err) {
    console.error('[offer-letter]', err.message);
    res.status(500).json({ error: 'Offer letter generation failed' });
  }
});

router.get('/lor', authRequired, async (req, res) => {
  try {
    const r = await query(
      `SELECT i.*, au.email, u.full_name, t.title AS course
       FROM interns i JOIN users u ON u.id = i.user_id
       JOIN neon_auth.user au ON au.id = u.auth_id
       LEFT JOIN internship_tracks t ON t.id = i.track_id
       WHERE i.user_id = $1`,
      [req.user.id]
    );
    const intern = r.rows[0];
    if (!intern) return res.status(404).json({ error: 'No intern record' });
    if (!intern.student_id) return res.status(403).json({ error: 'LOR not available yet' });
    const end = new Date(intern.end_date);
    const issueDate = new Date(end.getTime() + 24 * 60 * 60 * 1000);
    if (new Date() < issueDate) return res.status(403).json({ error: 'LOR unlocks after your program end date' });

    const pdf = await generateLORPDF({
      fullName: intern.full_name,
      course: intern.course || 'Internship Program',
      startDate: intern.start_date.toISOString().slice(0, 10),
      endDate: intern.end_date.toISOString().slice(0, 10),
    });
    await query('UPDATE interns SET lor_status = $1 WHERE id = $2', ['issued', intern.id]);
    await servePdf(res, pdf, `ElevateDev-LOR-${intern.full_name.split(' ')[0]}.pdf`);
  } catch (err) {
    console.error('[lor]', err.message);
    res.status(500).json({ error: 'LOR generation failed' });
  }
});

router.get('/invoice', authRequired, async (req, res) => {
  try {
    const r = await query(
      `SELECT i.*, au.email, u.full_name, t.title AS course
       FROM interns i JOIN users u ON u.id = i.user_id
       JOIN neon_auth.user au ON au.id = u.auth_id
       LEFT JOIN internship_tracks t ON t.id = i.track_id
       WHERE i.user_id = $1`,
      [req.user.id]
    );
    const intern = r.rows[0];
    if (!intern || intern.invoice_status !== 'paid') {
      return res.status(403).json({ error: 'Invoice not available' });
    }
    const pdf = await generateInvoicePDF({
      fullName: intern.full_name,
      course: intern.course || 'Internship Program',
      amountPkr: intern.invoice_amount_pkr || 0,
      invoiceNo: `INV-${intern.id.slice(0, 8).toUpperCase()}`,
    });
    await servePdf(res, pdf, `ElevateDev-Invoice-${intern.id.slice(0, 8).toUpperCase()}.pdf`);
  } catch (err) {
    console.error('[invoice]', err.message);
    res.status(500).json({ error: 'Invoice generation failed' });
  }
});

export default router;
