// Job Portal API server.
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';
import { asyncRoute, errorHandler } from './errors.js';
import authRoutes from './routes/auth.js';
import metaRoutes from './routes/meta.js';
import seekerRoutes from './routes/seekers.js';
import jobRoutes from './routes/jobs.js';
import applicationRoutes from './routes/applications.js';
import reportRoutes from './routes/reports.js';

const app = express();
// Security headers (stop the site being framed, sniffing content types, etc.)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
app.use(cors({ origin: process.env.CLIENT_ORIGIN || ['http://localhost:5173', 'http://localhost:4000'] }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', asyncRoute(async (req, res) => {
  const { rows: [r] } = await pool.query('SELECT now() AS time');
  res.json({ status: 'ok', database_time: r.time });
}));
app.use('/api/auth', authRoutes);
app.use('/api', metaRoutes, seekerRoutes, jobRoutes, applicationRoutes, reportRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown API endpoint.' }));

// After `npm run build` in client/, the same server also serves the website.
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use(errorHandler);

const port = Number(process.env.PORT) || 4000;
const server = app.listen(port, () => {
  console.log(`Job Portal API running on http://localhost:${port}`);
});
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use. Is the server already running in another Terminal window?`);
    process.exit(1);
  }
  throw err;
});
