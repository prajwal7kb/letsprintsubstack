import { Router } from 'express';
import { FetchPostError, fetchSubstackPost } from '../services/fetcher.js';

export const fetchRouter = Router();

fetchRouter.post('/fetch-post', async (req, res) => {
  const url = typeof req.body?.url === 'string' ? req.body.url : '';
  try {
    const article = await fetchSubstackPost(url);
    res.json({ article });
  } catch (err) {
    if (err instanceof FetchPostError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    const message =
      err instanceof Error ? err.message : 'Unexpected error while fetching the Substack post.';
    res.status(500).json({ error: message, code: 'UNKNOWN_ERROR' });
  }
});

function isSafePublicUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

fetchRouter.get('/image-proxy', async (req, res) => {
  const target = typeof req.query.url === 'string' ? req.query.url : '';
  if (!isSafePublicUrl(target)) {
    res.status(400).json({ error: 'Invalid or disallowed image URL' });
    return;
  }

  try {
    const upstream = await fetch(target, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      },
    });
    if (!upstream.ok) {
      res.status(upstream.status).end();
      return;
    }
    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    if (!contentType.startsWith('image/')) {
      res.status(415).json({ error: 'Target is not an image' });
      return;
    }
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buf);
  } catch {
    res.status(502).json({ error: 'Failed to proxy image' });
  }
});
