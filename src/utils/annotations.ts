import type {
  Annotation,
  AnnotationState,
  ReaderId,
  ReaderProfile,
} from '../types/newspaper';

export function createDefaultAnnotationState(): AnnotationState {
  return {
    activeReaderId: 'prajwal',
    displayMode: 'margin',
    includeInExport: true,
    readers: {
      prajwal: {
        id: 'prajwal',
        name: 'Prajwal',
        color: '#2563eb',
      },
      nafisa: {
        id: 'nafisa',
        name: 'Nafisa',
        color: '#be185d',
      },
    },
    readersNote: {
      enabled: false,
      authorId: 'prajwal',
      text: '',
    },
    items: [],
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return `rgba(37, 99, 235, ${alpha})`;
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function applyHighlightsToHtml(
  html: string,
  annotations: Annotation[],
  readers: Record<ReaderId, ReaderProfile>,
  noteNumberById: Map<string, number>
): string {
  if (!annotations.length || typeof document === 'undefined') {
    return html;
  }

  const container = document.createElement('div');
  container.innerHTML = html;

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const textNodes: Array<{ node: Text; start: number; end: number }> = [];
  let cursor = 0;
  let current = walker.nextNode();
  while (current) {
    const txt = current as Text;
    const len = txt.data.length;
    textNodes.push({ node: txt, start: cursor, end: cursor + len });
    cursor += len;
    current = walker.nextNode();
  }

  for (const { node, start, end } of textNodes) {
    const overlapping = annotations.filter(
      (a) => a.endOffset > start && a.startOffset < end
    );
    if (overlapping.length === 0) continue;

    const cutPoints = new Set<number>([0, node.data.length]);
    for (const ann of overlapping) {
      cutPoints.add(Math.max(0, ann.startOffset - start));
      cutPoints.add(Math.min(node.data.length, ann.endOffset - start));
    }

    const sortedCuts = Array.from(cutPoints).sort((a, b) => a - b);
    const frag = document.createDocumentFragment();

    for (let i = 0; i < sortedCuts.length - 1; i++) {
      const segStart = sortedCuts[i];
      const segEnd = sortedCuts[i + 1];
      if (segEnd <= segStart) continue;

      const sliceText = node.data.slice(segStart, segEnd);
      const absStart = start + segStart;
      const absEnd = start + segEnd;

      const active = overlapping.filter(
        (a) => a.startOffset <= absStart && a.endOffset >= absEnd
      );

      if (active.length === 0) {
        frag.appendChild(document.createTextNode(sliceText));
        continue;
      }

      const primary = active[active.length - 1];
      const primaryColor = readers[primary.readerId]?.color || '#2563eb';
      const mark = document.createElement('mark');
      mark.className = 'np-highlight';
      mark.dataset.annotationIds = active.map((a) => a.id).join(',');
      mark.style.backgroundColor = hexToRgba(primaryColor, 0.22);
      mark.style.borderBottom = `1.5px solid ${primaryColor}`;
      mark.textContent = sliceText;
      frag.appendChild(mark);

      // Attach numbered badge at the exact end of any annotation with a note
      for (const ann of active) {
        if (ann.endOffset === absEnd && ann.note.trim()) {
          const num = noteNumberById.get(ann.id);
          if (num !== undefined) {
            const badge = document.createElement('sup');
            badge.className = 'np-highlight-badge';
            badge.dataset.annotationBadge = ann.id;
            badge.style.backgroundColor = readers[ann.readerId]?.color || '#2563eb';
            badge.textContent = String(num);
            frag.appendChild(badge);
          }
        }
      }
    }

    node.parentNode?.replaceChild(frag, node);
  }

  return container.innerHTML;
}

export function extractSelectionAnchor(): {
  blockId: string;
  startOffset: number;
  endOffset: number;
  quote: string;
  rect: DOMRect;
} | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;

  const range = sel.getRangeAt(0);
  const rawQuote = sel.toString().trim();
  if (!rawQuote) return null;

  const findBlockHost = (node: Node | null): HTMLElement | null => {
    let curr: Node | null = node;
    while (curr) {
      if (curr instanceof HTMLElement && curr.dataset.blockId) {
        return curr;
      }
      curr = curr.parentNode;
    }
    return null;
  };

  const startHost = findBlockHost(range.startContainer);
  const endHost = findBlockHost(range.endContainer);
  if (!startHost) return null;

  const blockId = startHost.dataset.blockId!;
  const baseOffset = Number(startHost.dataset.charOffset || '0');

  const computeLocalOffset = (host: HTMLElement, targetNode: Node, targetOffset: number): number => {
    const preRange = document.createRange();
    preRange.selectNodeContents(host);
    try {
      preRange.setEnd(targetNode, targetOffset);
    } catch {
      return 0;
    }
    // Exclude highlight badges from text length calculation
    const frag = preRange.cloneContents();
    frag.querySelectorAll('.np-highlight-badge').forEach((el) => el.remove());
    return (frag.textContent || '').length;
  };

  const localStart = computeLocalOffset(startHost, range.startContainer, range.startOffset);
  let localEnd: number;

  if (endHost && endHost === startHost) {
    localEnd = computeLocalOffset(startHost, range.endContainer, range.endOffset);
  } else {
    // Clamp multi-block selection to the end of the starting block fragment
    const clone = startHost.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.np-highlight-badge').forEach((el) => el.remove());
    localEnd = (clone.textContent || '').length;
  }

  const startOffset = baseOffset + Math.min(localStart, localEnd);
  const endOffset = baseOffset + Math.max(localStart, localEnd);
  if (endOffset <= startOffset) return null;

  const rect = range.getBoundingClientRect();
  return {
    blockId,
    startOffset,
    endOffset,
    quote: rawQuote,
    rect,
  };
}

export interface MergeAnnotationsResult {
  merged: Annotation[];
  addedCount: number;
  updatedCount: number;
  preservedCount: number;
}

export function mergeAnnotations(
  existing: Annotation[],
  incoming: Annotation[]
): MergeAnnotationsResult {
  const byId = new Map<string, Annotation>();
  for (const item of existing) {
    byId.set(item.id, item);
  }

  let addedCount = 0;
  let updatedCount = 0;
  let preservedCount = existing.length;

  for (const item of incoming) {
    const prev = byId.get(item.id);
    if (!prev) {
      byId.set(item.id, item);
      addedCount++;
    } else if (new Date(item.updatedAt).getTime() > new Date(prev.updatedAt).getTime()) {
      byId.set(item.id, item);
      updatedCount++;
      preservedCount = Math.max(0, preservedCount - 1);
    }
  }

  const merged = Array.from(byId.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  return { merged, addedCount, updatedCount, preservedCount };
}
