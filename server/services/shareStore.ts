import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import type { ShareBundle } from '../../src/types/newspaper.js';

function isValidShareId(id: string): boolean {
  return /^[A-Za-z0-9_-]{6,32}$/.test(id);
}

async function ensureShareDir(): Promise<void> {
  await fs.mkdir(config.shareDataDir, { recursive: true });
}

export async function saveShareBundle(
  bundle: Omit<ShareBundle, 'id' | 'exportedAt' | 'version'>
): Promise<{ id: string; bundle: ShareBundle }> {
  await ensureShareDir();
  const id = crypto.randomBytes(6).toString('base64url');
  const fullBundle: ShareBundle = {
    version: 1,
    id,
    exportedAt: new Date().toISOString(),
    article: bundle.article,
    settings: bundle.settings,
    readers: bundle.readers,
    readersNote: bundle.readersNote,
    annotations: Array.isArray(bundle.annotations) ? bundle.annotations : [],
  };

  const filePath = path.join(config.shareDataDir, `${id}.json`);
  await fs.writeFile(filePath, JSON.stringify(fullBundle, null, 2), 'utf8');
  return { id, bundle: fullBundle };
}

export async function getShareBundle(id: string): Promise<ShareBundle | null> {
  if (!isValidShareId(id)) {
    return null;
  }
  const filePath = path.join(config.shareDataDir, `${id}.json`);
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as ShareBundle;
    if (!parsed || !parsed.article || !parsed.settings) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
