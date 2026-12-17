import type {
  AnnotationState,
  ArticleData,
  LayoutSettings,
  ShareBundle,
} from '../types/newspaper';
import { mergeAnnotations, type MergeAnnotationsResult } from './annotations';

export function buildShareBundle(
  article: ArticleData,
  settings: LayoutSettings,
  annotations: AnnotationState
): ShareBundle {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    article,
    settings,
    readers: annotations.readers,
    readersNote: annotations.readersNote,
    annotations: annotations.items,
  };
}

export async function createShareLink(bundle: ShareBundle): Promise<{
  id: string;
  shareUrl: string;
}> {
  const res = await fetch('/api/shares', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bundle),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Could not create share link');
  }
  const url = new URL(window.location.href);
  url.search = `?share=${encodeURIComponent(data.id)}`;
  url.hash = '';
  return { id: data.id, shareUrl: url.toString() };
}

export async function fetchShareByIdOrUrl(input: string): Promise<ShareBundle> {
  let id = input.trim();
  if (id.includes('share=')) {
    try {
      const parsed = new URL(id, window.location.origin);
      id = parsed.searchParams.get('share') || id;
    } catch {
      const match = id.match(/share=([A-Za-z0-9_-]+)/);
      if (match) id = match[1];
    }
  }

  const res = await fetch(`/api/shares/${encodeURIComponent(id)}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Share link not found');
  }
  return data.bundle as ShareBundle;
}

export function downloadShareJson(bundle: ShareBundle): void {
  const slug = bundle.article.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const filename = `${slug || 'article'}.letsprintsubstack.json`;
  const blob = new Blob([JSON.stringify(bundle, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseShareBundleJson(rawText: string): ShareBundle {
  const parsed = JSON.parse(rawText) as ShareBundle;
  if (!parsed || typeof parsed !== 'object' || !parsed.article || !parsed.settings) {
    throw new Error('This file is not a valid letsprintsubstack share bundle.');
  }
  return parsed;
}

export function mergeShareAnnotationsIntoState(
  current: AnnotationState,
  incoming: ShareBundle
): {
  nextState: AnnotationState;
  stats: MergeAnnotationsResult;
} {
  const stats = mergeAnnotations(current.items, incoming.annotations || []);
  const nextReadersNote =
    current.readersNote.enabled && current.readersNote.text.trim()
      ? current.readersNote
      : incoming.readersNote || current.readersNote;

  const otherReader = current.activeReaderId === 'prajwal' ? 'nafisa' : 'prajwal';
  return {
    nextState: {
      ...current,
      readers: {
        ...current.readers,
        [otherReader]: {
          ...current.readers[otherReader],
          ...(incoming.readers?.[otherReader] || {}),
        },
      },
      readersNote: nextReadersNote,
      items: stats.merged,
    },
    stats,
  };
}
