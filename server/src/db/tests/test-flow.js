import { query } from '../../config/db.js';

const BASE = 'http://localhost:3000';
const ts = Date.now();
const studentEmail = `student.${ts}@elevatedev.pk`;
const adminEmail = `admin.${ts}@elevatedev.pk`;

async function call(path, { method = 'GET', body, cookie } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, cookie: res.headers.get('set-cookie') };
}

let r = await call('/api/auth/signup', { method: 'POST', body: { name: 'Site Admin', email: adminEmail, password: 'AdminPass123!' } });
const adminCookie = r.cookie?.split(';')[0] || '';
await query('UPDATE users SET role = $1 WHERE id = $2', ['admin', r.data.user.id]);
console.log('ADMIN READY');

r = await call('/api/auth/signup', { method: 'POST', body: { name: 'Alice Student', email: studentEmail, password: 'Student123!' } });
const studentCookie = r.cookie?.split(';')[0] || '';
console.log('STUDENT READY');

r = await call('/api/applications', { method: 'POST', cookie: studentCookie, body: { type: 'internship', trackId: 2 } });
console.log('APPLY', r.status, r.data.message);

r = await call('/api/admin/applications', { cookie: adminCookie });
const app = r.data.data.find((a) => a.type === 'internship' && a.status === 'pending');
console.log('ADMIN APPS', r.status, 'pending internship found:', !!app);

r = await call(`/api/admin/applications/${app.id}/decide`, { method: 'POST', cookie: adminCookie, body: { action: 'approve' } });
console.log('APPROVE', r.status, JSON.stringify(r.data));

r = await call('/api/portal/dashboard', { cookie: studentCookie });
const d = r.data.data;
console.log('DASHBOARD', r.status);
if (d) {
  console.log('  name:', d.fullName, '| studentId:', d.studentId, '| track:', d.domain);
  console.log('  progress:', d.progressPercent, '| certStatus:', d.certificateStatus, '| offerStatus:', d.offerLetterStatus);
  console.log('  projects:', d.projects.map((p) => `${p.number}:${p.status}`).join(' '));
  console.log('  checkpoints:', d.checkpoints.length, '| announcements:', d.announcements.length);
}

r = await call('/api/portal/offer-letter', { cookie: studentCookie });
console.log('OFFER LETTER', r.status, r.data?.substring?.(0, 5) === '%PDF-' ? 'PDF OK' : r.data?.error || 'unexpected');

r = await call(`/api/verify?studentId=${encodeURIComponent(d.studentId)}`);
console.log('VERIFY', r.status, 'success:', r.data.success, '| status:', r.data.data?.status);

r = await call('/api/portal/certificate', { cookie: studentCookie });
console.log('CERT before end (expect 403):', r.status, r.data?.error);

// Admin issues certificate manually
r = await call('/api/admin/interns', { cookie: adminCookie });
const intern = r.data.data.find((i) => i.full_name === 'Alice Student');
console.log('ADMIN INTERNS', r.status, 'intern found:', !!intern);

r = await call(`/api/admin/interns/${intern.id}/certificate`, { method: 'POST', cookie: adminCookie, body: {} });
console.log('ADMIN ISSUE CERT', r.status, JSON.stringify(r.data));

r = await call(`/api/admin/interns/${intern.id}/invoice`, { method: 'POST', cookie: adminCookie, body: { amountPkr: 4999 } });
console.log('ADMIN ISSUE INVOICE', r.status, JSON.stringify(r.data));

r = await call('/api/portal/dashboard', { cookie: studentCookie });
console.log('DASH after cert/invoice', r.status, 'certStatus:', r.data.data?.certificateStatus, 'invoiceStatus:', r.data.data?.invoiceStatus);

// admin stats
r = await call('/api/admin/stats', { cookie: adminCookie });
console.log('ADMIN STATS', r.status, JSON.stringify(r.data.data));

process.exit(0);
