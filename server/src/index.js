import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import authRoutes from './routes/auth.js';
import verificationRoutes from './routes/verification.js';
import portalRoutes from './routes/portal.js';
import applicationRoutes from './routes/applications.js';
import contactRoutes from './routes/contact.js';
import chatRoutes from './routes/chat.js';
import adminRoutes from './routes/admin.js';
import { query } from './config/db.js';
import { getUploadedFile } from './services/files.js';
import { getAllPages } from './services/pages.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(__dirname, '..', '..', 'public');

const app = express();
app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: false,
}));
const APP_ORIGIN = process.env.APP_ORIGIN
  || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');
app.use(cors({ origin: APP_ORIGIN, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

app.use('/api/auth', authRoutes);
app.use('/api/verify', verificationRoutes);
app.use('/api/portal', portalRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/admin', adminRoutes);

app.get('/api/files/:name', async (req, res) => {
  try {
    const file = await getUploadedFile(req.params.name);
    if (!file) return res.status(404).json({ error: 'Not found' });
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(file.data);
  } catch (err) {
    console.error('[files]', err.message);
    res.status(500).json({ error: 'Failed to load file' });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, app: 'ElevateDev', time: new Date().toISOString() });
});

app.get('/api/catalogs', async (req, res) => {
  try {
    const tracks = await query('SELECT * FROM internship_tracks WHERE is_active = true ORDER BY category, title');
    res.set('Cache-Control', 'public, max-age=30, s-maxage=60, stale-while-revalidate=300');
    res.json({ success: true, data: { tracks: tracks.rows, courses: [] } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/pages', async (req, res) => {
  try {
    const pages = await getAllPages();
    res.set('Cache-Control', 'public, max-age=30, s-maxage=60, stale-while-revalidate=300');
    res.json({ success: true, data: pages });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get(/^\/training(\.html)?(\/.*)?$/i, (req, res) => {
  res.redirect(302, '/internships.html');
});

app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

// SPA-ish fallback for known clean URLs
app.get(/^\/(intern-portal|admin|verify|certificate|offer-letter|lor|login|signup)(\/.*)?$/, (req, res) => {
  const page = req.path.split('/')[1];
  res.sendFile(join(PUBLIC_DIR, `${page}.html`));
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[server]', err);
  res.status(500).json({ error: 'Server error' });
});

if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`ElevateDev server running at http://localhost:${PORT}`);
  });
}

export default app;
