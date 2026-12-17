import { Router } from 'express';
import { renderPdfFromHtml, renderPngFromHtml } from '../services/exporter.js';

export const exportRouter = Router();

function sanitizeFilename(raw: string): string {
  return (
    (raw || 'letsprintsubstack')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'letsprintsubstack'
  );
}

exportRouter.post('/export/pdf', async (req, res) => {
  try {
    const { html, widthMm, heightMm, filename } = req.body || {};
    if (typeof html !== 'string' || !html.trim()) {
      res.status(400).json({ error: 'Missing export HTML payload.' });
      return;
    }

    const pdf = await renderPdfFromHtml(
      html,
      Number(widthMm) || 210,
      Number(heightMm) || 297
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${sanitizeFilename(filename)}.pdf"`
    );
    res.send(pdf);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'PDF export failed.';
    res.status(500).json({ error: message });
  }
});

exportRouter.post('/export/png', async (req, res) => {
  try {
    const { html, widthMm, heightMm, filename } = req.body || {};
    if (typeof html !== 'string' || !html.trim()) {
      res.status(400).json({ error: 'Missing export HTML payload.' });
      return;
    }

    const png = await renderPngFromHtml(
      html,
      Number(widthMm) || 210,
      Number(heightMm) || 297
    );

    res.setHeader('Content-Type', 'image/png');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${sanitizeFilename(filename)}.png"`
    );
    res.send(png);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'PNG export failed.';
    res.status(500).json({ error: message });
  }
});
