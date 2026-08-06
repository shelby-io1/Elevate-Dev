import { query } from '../../config/db.js';

const cols = await query(
  "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema='neon_auth' AND table_name='user' ORDER BY ordinal_position"
);
console.log('neon_auth.user columns:');
console.table(cols.rows);

const cols2 = await query(
  "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema='neon_auth' AND table_name='session' ORDER BY ordinal_position"
);
console.log('neon_auth.session columns:');
console.table(cols2.rows);

const users = await query("SELECT id, name, email, role, email_verified, banned FROM neon_auth.user ORDER BY created_at DESC LIMIT 5");
console.log('recent users:');
console.table(users.rows);

process.exit(0);
