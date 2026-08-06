import { query } from '../../config/db.js';

try {
  const r = await query('SELECT version()');
  console.log('CONNECTED:', r.rows[0].version);
  const t = await query(
    "SELECT table_schema, table_name FROM information_schema.tables WHERE table_schema IN ('public','neon_auth') ORDER BY table_schema, table_name"
  );
  console.log('TABLES:', t.rows.map((x) => x.table_schema + '.' + x.table_name).join(', ') || '(none)');
} catch (e) {
  console.error('DB ERROR:', e.message);
}
process.exit(0);
