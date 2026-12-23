import { query } from '../config/db.js';

let ensured = false;

export async function ensureVerificationsTable() {
  if (ensured) return;
  await query(`
    CREATE TABLE IF NOT EXISTS verified_certificates (
      id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      certificate_id   TEXT NOT NULL UNIQUE,
      full_name        TEXT NOT NULL,
      email            TEXT NOT NULL DEFAULT '',
      program          TEXT NOT NULL,
      program_type     TEXT NOT NULL DEFAULT 'internship' CHECK (program_type IN ('internship','training')),
      start_date       DATE,
      end_date         DATE,
      issue_date       DATE NOT NULL DEFAULT current_date,
      status           TEXT NOT NULL DEFAULT 'valid' CHECK (status IN ('valid','pending','revoked')),
      notes            TEXT NOT NULL DEFAULT '',
      verify_count     INT NOT NULL DEFAULT 0,
      last_verified_at TIMESTAMPTZ,
      created_by       UUID REFERENCES users(id),
      created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_vc_cert_id ON verified_certificates(lower(certificate_id));
    CREATE INDEX IF NOT EXISTS idx_vc_email ON verified_certificates(lower(email));
  `);
  ensured = true;
}

export async function generateNextCertificateId(programType = 'internship') {
  await ensureVerificationsTable();
  const year = new Date().getFullYear();
  const prefix = programType === 'training' ? `EDEV-TRN-${year}-` : `EDEV-INT-${year}-`;
  const r = await query(
    `SELECT certificate_id FROM verified_certificates WHERE certificate_id LIKE $1`,
    [`${prefix}%`]
  );
  let maxSeq = 0;
  for (const row of r.rows) {
    const tail = parseInt(row.certificate_id.slice(prefix.length), 10);
    if (!Number.isNaN(tail) && tail > maxSeq) maxSeq = tail;
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}
