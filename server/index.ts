import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { config, ROOT_DIR } from './config.js';
import { fetchRouter } from './routes/fetch.js';
import { shareRouter } from './routes/share.js';

const app = express();

app.use(
  cors({
    origin: config.clientOrigin,
  })
);
app.use(express.json({ limit: '25mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'letsprintsubstack' });
});

app.use('/api', fetchRouter);
app.use('/api', shareRouter);

const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(config.port, () => {
  console.log(`letsprintsubstack server running on http://localhost:${config.port}`);
});
