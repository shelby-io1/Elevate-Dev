import { query } from '../config/db.js';

// Usage: npm run db:admin -- <email>
// Promotes an existing user to the 'admin' role by their auth email.

const email = (process.argv[2] || '').trim().toLowerCase();

if (!email) {
  console.error('Usage: npm run db:admin -- <email>');
  console.error('Example: npm run db:admin -- admin@elevatedev.pk');
  process.exit(1);
}

const r = await query(
  `SELECT us.id, au.email
   FROM neon_auth.user au
   JOIN users us ON us.auth_id = au.id
   WHERE lower(au.email) = $1`,
  [email]
);

if (r.rows.length === 0) {
  console.error(`No user found for "${email}". Ask them to sign up first, then re-run this script.`);
  process.exit(1);
}

const user = r.rows[0];
await query(`UPDATE users SET role = 'admin', updated_at = now() WHERE id = $1`, [user.id]);

console.log(`Promoted ${user.email} to admin.`);
process.exit(0);
