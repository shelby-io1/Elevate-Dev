import { query } from '../../config/db.js';

try {
  const r = await query('SELECT count(*) AS c FROM neon_auth.user');
  console.log('user count:', r.rows[0].c);
  const u = await query('SELECT id, email, role FROM neon_auth.user ORDER BY "createdAt" DESC LIMIT 5');
  console.log(JSON.stringify(u.rows));
} catch (e) {
  console.error('ERROR:', e.message);
}
process.exit(0);
