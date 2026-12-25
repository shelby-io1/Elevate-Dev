import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { query } from '../config/db.js';
import { DATA_DIR, ensureDataDir } from '../config/paths.js';

let tableReady = false;

async function ensureFilesTable() {
  if (tableReady) return;
  await query(`
    CREATE TABLE IF NOT EXISTS uploaded_files (
      filename TEXT PRIMARY KEY,
      mime_type TEXT NOT NULL,
      data BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  tableReady = true;
}

const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
};

export function guessMimeType(filename) {
  return MIME_BY_EXT[extname(filename).toLowerCase()] || 'application/octet-stream';
}

export async function saveUploadedFile(filename, buffer, mimeType) {
  const safeName = basename(filename);
  const mime = mimeType || guessMimeType(safeName);

  await ensureFilesTable();
  await query(
    `INSERT INTO uploaded_files (filename, mime_type, data)
     VALUES ($1, $2, $3)
     ON CONFLICT (filename) DO UPDATE SET mime_type = EXCLUDED.mime_type, data = EXCLUDED.data`,
    [safeName, mime, buffer]
  );

  // Also keep a local copy when running outside Vercel serverless
  if (!process.env.VERCEL) {
    try {
      ensureDataDir();
      writeFileSync(join(DATA_DIR, safeName), buffer);
    } catch {
      // ignore local disk write failures if DB succeeded
    }
  }

  return `/api/files/${safeName}`;
}

export async function getUploadedFile(filename) {
  const safeName = basename(filename);
  if (!safeName || safeName !== filename) return null;

  const localPath = join(DATA_DIR, safeName);
  if (existsSync(localPath)) {
    return {
      data: readFileSync(localPath),
      mimeType: guessMimeType(safeName),
    };
  }

  await ensureFilesTable();
  const r = await query(
    'SELECT mime_type, data FROM uploaded_files WHERE filename = $1',
    [safeName]
  );
  if (r.rows.length === 0) return null;
  return {
    data: r.rows[0].data,
    mimeType: r.rows[0].mime_type || guessMimeType(safeName),
  };
}
