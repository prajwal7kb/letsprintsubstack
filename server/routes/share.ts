import { Router } from 'express';
import { getShareBundle, saveShareBundle } from '../services/shareStore.js';

export const shareRouter = Router();

shareRouter.post('/shares', async (req, res) => {
  try {
    const { article, settings, readers, readersNote, annotations } = req.body || {};
    if (!article || !article.title || !settings || !readers) {
      res.status(400).json({ error: 'Missing required share bundle fields.' });
      return;
    }

    const result = await saveShareBundle({
      article,
      settings,
      readers,
      readersNote: readersNote || { enabled: false, authorId: 'prajwal', text: '' },
      annotations: Array.isArray(annotations) ? annotations : [],
    });

    res.status(201).json({ id: result.id, bundle: result.bundle });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save share bundle.';
    res.status(500).json({ error: message });
  }
});

shareRouter.get('/shares/:id', async (req, res) => {
  try {
    const bundle = await getShareBundle(req.params.id);
    if (!bundle) {
      res.status(404).json({ error: 'Shared newspaper link not found.' });
      return;
    }
    res.json({ bundle });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load shared bundle.';
    res.status(500).json({ error: message });
  }
});
