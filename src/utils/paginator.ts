import type {
  Annotation,
  AnnotationDisplayMode,
  ArticleBlock,
  ArticleData,
  LayoutSettings,
  ReaderId,
  ReaderProfile,
  ReadersNote,
} from '../types/newspaper';
import { getEffectivePaperSizeMm } from '../data/presets';
import { applyHighlightsToHtml } from './annotations';

export interface PaginatedFragment {
  key: string;
  blockId?: string;
  type: ArticleBlock['type'] | 'pullquote';
  charOffset: number;
  splitStart?: boolean;
  splitEnd?: boolean;
  isFirstParagraph?: boolean;
  html: string;
  imageSrc?: string;
  imageAlt?: string;
  caption?: string;
}

export interface PageAnnotationItem {
  annotation: Annotation;
  number: number;
}

export interface PaginatedPage {
  pageNumber: number;
  totalPages: number;
  isFirstPage: boolean;
  isLastPage: boolean;
  fragments: PaginatedFragment[];
  pageNotes: PageAnnotationItem[];
  hasMarginRail: boolean;
}

export function buildNewspaperCssVars(settings: LayoutSettings): Record<string, string> {
  const { widthMm, heightMm } = getEffectivePaperSizeMm(settings);
  const { margins, columns, columnGap, columnRule, fonts, typography, colors, toggles } =
    settings;

  const mastheadPt = Math.max(20, Math.min(44, Number((widthMm * 0.145).toFixed(1))));
  const headlinePt = Math.max(17, Math.min(36, Number((widthMm * 0.115).toFixed(1))));
  const deckPt = Math.max(9.5, Math.min(15, Number((widthMm * 0.048).toFixed(1))));
  const coverMaxMm = Math.max(36, Math.min(92, Number((heightMm * 0.24).toFixed(1))));
  const figureMaxMm = Math.max(40, Math.min(130, Number((heightMm * 0.36).toFixed(1))));

  const colRuleStr = columnRule.enabled
    ? `${columnRule.thickness}px ${columnRule.style} color-mix(in srgb, ${colors.ink} 28%, transparent)`
    : 'none';

  return {
    '--paper-width': `${widthMm}mm`,
    '--paper-height': `${heightMm}mm`,
    '--margin-top': `${margins.top}mm`,
    '--margin-right': `${margins.right}mm`,
    '--margin-bottom': `${margins.bottom}mm`,
    '--margin-left': `${margins.left}mm`,
    '--paper-color': colors.paper,
    '--ink-color': colors.ink,
    '--accent-color': colors.accent,
    '--font-masthead': fonts.masthead,
    '--font-headline': fonts.headline,
    '--font-subtitle': fonts.subtitleByline,
    '--font-body': fonts.body,
    '--masthead-font-size': `${mastheadPt}pt`,
    '--headline-font-size': `${headlinePt}pt`,
    '--deck-font-size': `${deckPt}pt`,
    '--cover-max-height': `${coverMaxMm}mm`,
    '--figure-max-height': `${figureMaxMm}mm`,
    '--col-count': String(columns),
    '--col-gap': `${columnGap}mm`,
    '--col-rule': colRuleStr,
    '--body-font-size': `${typography.fontSize}pt`,
    '--body-line-height': String(typography.lineHeight),
    '--body-letter-spacing': `${typography.letterSpacing}em`,
    '--body-align': typography.textAlign,
    '--body-hyphens': toggles.hyphenation ? 'auto' : 'none',
  };
}

function extractQuotableSentences(blocks: ArticleBlock[]): Map<number, string> {
  const candidates: Array<{ idx: number; score: number; quote: string }> = [];
  const paragraphIndices = blocks
    .map((b, i) => (b.type === 'paragraph' ? i : -1))
    .filter((i) => i >= 0);

  if (paragraphIndices.length < 5) return new Map();

  for (let i = 1; i < blocks.length - 1; i++) {
    const b = blocks[i];
    if (b.type !== 'paragraph') continue;
    const sentences = b.text.match(/[^.!?]+[.!?]+/g) || [];
    for (const raw of sentences) {
      const s = raw.trim();
      if (s.length < 68 || s.length > 175) continue;
      if (/^(however|also|for example|in addition|as noted)/i.test(s)) continue;
      // Favor crisp declarative statements without URLs or heavy numbers
      if (/https?:\/\//i.test(s)) continue;
      let score = 100 - Math.abs(115 - s.length);
      if (s.includes('—') || s.includes(':')) score += 12;
      if (s.endsWith('!') || s.endsWith('?')) score += 6;
      candidates.push({ idx: i, score, quote: s });
    }
  }

  if (candidates.length === 0) return new Map();
  candidates.sort((a, b) => b.score - a.score);

  const chosen = new Map<number, string>();
  const firstHalf = candidates.find((c) => c.idx <= Math.floor(blocks.length * 0.55));
  if (firstHalf) chosen.set(firstHalf.idx, firstHalf.quote);

  const secondHalf = candidates.find(
    (c) =>
      c.idx > Math.floor(blocks.length * 0.55) &&
      (!firstHalf || Math.abs(c.idx - firstHalf.idx) >= 3)
  );
  if (secondHalf && blocks.length >= 10) chosen.set(secondHalf.idx, secondHalf.quote);

  return chosen;
}

interface SourceRenderUnit {
  key: string;
  blockId?: string;
  type: PaginatedFragment['type'];
  html: string;
  text: string;
  isFirstParagraph?: boolean;
  imageSrc?: string;
  imageAlt?: string;
  caption?: string;
}

function buildSourceUnits(
  article: ArticleData,
  settings: LayoutSettings,
  annotations: Annotation[],
  readers: Record<ReaderId, ReaderProfile>,
  includeAnnotations: boolean,
  noteNumberById: Map<string, number>
): SourceRenderUnit[] {
  const pullQuoteMap = settings.toggles.pullQuotes
    ? extractQuotableSentences(article.blocks)
    : new Map<number, string>();

  const units: SourceRenderUnit[] = [];
  let seenFirstParagraph = false;

  article.blocks.forEach((block, idx) => {
    if (block.type === 'figure' && !settings.toggles.images) {
      return;
    }

    let html = block.html;
    if (
      includeAnnotations &&
      annotations.length > 0 &&
      block.type !== 'figure' &&
      block.type !== 'hr'
    ) {
      const blockAnns = annotations.filter((a) => a.blockId === block.id);
      if (blockAnns.length > 0) {
        // Apply highlights on inner content of single-root blocks safely
        html = applyHighlightsToHtml(block.html, blockAnns, readers, noteNumberById);
      }
    }

    const isFirstPara = block.type === 'paragraph' && !seenFirstParagraph;
    if (isFirstPara) seenFirstParagraph = true;

    units.push({
      key: block.id,
      blockId: block.id,
      type: block.type,
      html,
      text: block.text,
      isFirstParagraph: isFirstPara,
      imageSrc: block.imageSrc,
      imageAlt: block.imageAlt,
      caption: block.caption,
    });

    const pq = pullQuoteMap.get(idx);
    if (pq) {
      units.push({
        key: `pullquote-${idx}`,
        type: 'pullquote',
        html: pq,
        text: pq,
      });
    }
  });

  return units;
}

/**
 * Splits an HTML fragment cleanly at a character offset in its visible text
 * (excluding `.np-highlight-badge` text nodes so annotation offsets stay exact).
 */
function splitElementHtmlAtOffset(
  elementHtml: string,
  charCut: number
): { leftHtml: string; rightHtml: string } {
  const temp = document.createElement('div');
  temp.innerHTML = elementHtml;
  const root = temp.firstElementChild || temp;

  let consumed = 0;

  const cloneSlice = (node: Node, keepBefore: boolean): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      const data = node.textContent || '';
      const start = consumed;
      const end = consumed + data.length;
      consumed = end;

      if (keepBefore) {
        if (start >= charCut) return null;
        if (end <= charCut) return document.createTextNode(data);
        return document.createTextNode(data.slice(0, charCut - start).replace(/\s+$/, ''));
      } else {
        if (end <= charCut) return null;
        if (start >= charCut) return document.createTextNode(data);
        return document.createTextNode(data.slice(charCut - start).replace(/^\s+/, ''));
      }
    }

    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      if (el.classList.contains('np-highlight-badge')) {
        // Badges belong at the end of their highlight (left side if cut is after badge position)
        const belongsLeft = consumed <= charCut;
        if ((keepBefore && belongsLeft) || (!keepBefore && !belongsLeft)) {
          return el.cloneNode(true);
        }
        return null;
      }

      const clone = el.cloneNode(false) as HTMLElement;
      let hasChild = false;
      for (const child of Array.from(el.childNodes)) {
        const sliced = cloneSlice(child, keepBefore);
        if (sliced) {
          clone.appendChild(sliced);
          hasChild = true;
        }
      }
      if (!hasChild && el.tagName !== 'BR') return null;
      return clone;
    }

    return null;
  };

  consumed = 0;
  const leftEl = root.cloneNode(false) as HTMLElement;
  for (const child of Array.from(root.childNodes)) {
    const sliced = cloneSlice(child, true);
    if (sliced) leftEl.appendChild(sliced);
  }

  consumed = 0;
  const rightEl = root.cloneNode(false) as HTMLElement;
  for (const child of Array.from(root.childNodes)) {
    const sliced = cloneSlice(child, false);
    if (sliced) rightEl.appendChild(sliced);
  }

  return {
    leftHtml: leftEl.outerHTML,
    rightHtml: rightEl.outerHTML,
  };
}

function getWordCutOffsets(text: string): number[] {
  const cuts: number[] = [];
  const regex = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    cuts.push(match.index + match[0].length);
  }
  return cuts;
}

function buildFragmentElement(
  frag: PaginatedFragment,
  settings: LayoutSettings
): HTMLElement {
  const wrapper = document.createElement('div');

  if (frag.type === 'pullquote') {
    const el = document.createElement('aside');
    el.className = `np-pullquote${settings.columns >= 3 ? ' is-wide' : ''}`;
    el.textContent = `“${frag.html}”`;
    return el;
  }

  if (frag.type === 'figure') {
    const fig = document.createElement('figure');
    const isFull = settings.images.widthMode === 'full' && settings.columns > 1;
    fig.className = [
      'np-figure',
      isFull ? 'is-full-width' : '',
      settings.images.grayscale ? 'np-img-grayscale' : '',
      settings.images.halftone ? 'np-img-halftone' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const frame = document.createElement('span');
    frame.className = 'np-img-frame';
    const img = document.createElement('img');
    img.src = frag.imageSrc || '';
    img.alt = frag.imageAlt || '';
    frame.appendChild(img);
    fig.appendChild(frame);

    if (settings.toggles.captions && frag.caption) {
      const cap = document.createElement('figcaption');
      cap.className = 'np-figcaption';
      cap.textContent = frag.caption;
      fig.appendChild(cap);
    }
    return fig;
  }

  wrapper.innerHTML = frag.html;
  const el = (wrapper.firstElementChild as HTMLElement) || wrapper;
  if (frag.blockId) {
    el.dataset.blockId = frag.blockId;
    el.dataset.charOffset = String(frag.charOffset);
  }
  if (frag.splitEnd) {
    el.dataset.splitEnd = 'true';
  }
  if (frag.type === 'paragraph' && frag.isFirstParagraph && settings.toggles.dropCap && !frag.splitStart) {
    el.classList.add('np-dropcap');
  }
  return el;
}

export function renderFragmentsToHtml(
  fragments: PaginatedFragment[],
  settings: LayoutSettings
): string {
  if (typeof document === 'undefined') {
    return fragments.map((f) => f.html).join('');
  }
  const host = document.createElement('div');
  for (const frag of fragments) {
    host.appendChild(buildFragmentElement(frag, settings));
  }
  return host.innerHTML;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildHeaderHtml(
  article: ArticleData,
  settings: LayoutSettings,
  readersNote: ReadersNote,
  readers: Record<ReaderId, ReaderProfile>,
  pageNum: number
): string {
  if (pageNum > 1) {
    return `
      <div class="np-running-header">
        <span>${escapeHtml(settings.masthead.title)}</span>
        <span class="np-running-title">${escapeHtml(article.title)}</span>
        <span>Continued from p. ${pageNum - 1}</span>
      </div>
    `;
  }

  let html = '';
  if (settings.toggles.masthead) {
    html += `
      <header class="np-masthead">
        <h2 class="np-masthead-title">${escapeHtml(settings.masthead.title)}</h2>
        ${
          settings.masthead.tagline
            ? `<div class="np-masthead-tagline">${escapeHtml(settings.masthead.tagline)}</div>`
            : ''
        }
        <div class="np-info-bar">
          <span>${escapeHtml(settings.masthead.volumeIssue)}</span>
          <span>${settings.toggles.dateLine ? escapeHtml(settings.masthead.dateLine) : ''}</span>
          <span>${escapeHtml(settings.masthead.estYear)}</span>
        </div>
      </header>
    `;
  }

  if (settings.toggles.sourceLine) {
    html += `<div class="np-source-line">From ${escapeHtml(article.publicationName)} on Substack</div>`;
  }

  if (readersNote.enabled && readersNote.text.trim()) {
    const reader = readers[readersNote.authorId];
    html += `
      <div class="np-readers-note" style="border-left-color: ${escapeHtml(reader?.color || '#2563eb')}">
        <div class="np-readers-note-label" style="color: ${escapeHtml(reader?.color || '#2563eb')}">
          Reader's Note — ${escapeHtml(reader?.name || 'Reader')}
        </div>
        <div>${escapeHtml(readersNote.text)}</div>
      </div>
    `;
  }

  const coverHtml =
    settings.toggles.images && article.coverImage
      ? `<figure class="np-cover-figure ${
          settings.images.widthMode === 'column' && settings.columns > 1 ? 'is-column-width' : ''
        } ${settings.images.grayscale ? 'np-img-grayscale' : ''} ${
          settings.images.halftone ? 'np-img-halftone' : ''
        }">
          <span class="np-img-frame"><img src="${article.coverImage}" alt="" /></span>
          ${
            settings.toggles.captions && article.coverCaption
              ? `<figcaption class="np-figcaption">${escapeHtml(article.coverCaption)}</figcaption>`
              : ''
          }
        </figure>`
      : '';

  html += `
    <div class="np-article-header">
      <h1 class="np-headline">${escapeHtml(article.title)}</h1>
      ${article.subtitle ? `<p class="np-deck">${escapeHtml(article.subtitle)}</p>` : ''}
      ${
        settings.toggles.byline && article.authorName
          ? `<div class="np-byline">By ${escapeHtml(article.authorName)}</div>`
          : ''
      }
      ${coverHtml}
      <div style="clear: both;"></div>
    </div>
  `;

  return html;
}

export async function paginateArticle(params: {
  article: ArticleData;
  settings: LayoutSettings;
  annotations: Annotation[];
  readers: Record<ReaderId, ReaderProfile>;
  readersNote: ReadersNote;
  displayMode: AnnotationDisplayMode;
  includeAnnotations: boolean;
}): Promise<PaginatedPage[]> {
  const {
    article,
    settings,
    annotations,
    readers,
    readersNote,
    displayMode,
    includeAnnotations,
  } = params;

  if (typeof document === 'undefined') return [];

  try {
    await document.fonts.ready;
  } catch {
    // proceed
  }

  // Assign stable footnote/margin note numbers to annotations with non-empty notes
  const blockOrder = new Map<string, number>();
  article.blocks.forEach((b, idx) => blockOrder.set(b.id, idx));

  const sortedAnnotated = [...annotations]
    .filter((a) => a.note.trim().length > 0)
    .sort((a, b) => {
      const ba = blockOrder.get(a.blockId) ?? 999999;
      const bb = blockOrder.get(b.blockId) ?? 999999;
      if (ba !== bb) return ba - bb;
      return a.startOffset - b.startOffset;
    });

  const noteNumberById = new Map<string, number>();
  sortedAnnotated.forEach((a, idx) => noteNumberById.set(a.id, idx + 1));

  const sourceUnits = buildSourceUnits(
    article,
    settings,
    annotations,
    readers,
    includeAnnotations,
    noteNumberById
  );

  // Offscreen measurement stage
  const stage = document.createElement('div');
  stage.style.position = 'fixed';
  stage.style.left = '-99999px';
  stage.style.top = '0';
  stage.style.visibility = 'hidden';
  stage.style.pointerEvents = 'none';
  stage.style.zIndex = '-1';
  document.body.appendChild(stage);

  const cssVars = buildNewspaperCssVars(settings);

  interface PendingItem {
    unit: SourceRenderUnit;
    charOffset: number;
    splitStart?: boolean;
  }

  const queue: PendingItem[] = sourceUnits.map((u) => ({
    unit: u,
    charOffset: 0,
  }));

  const pages: Array<{
    pageNumber: number;
    fragments: PaginatedFragment[];
    pageNotes: PageAnnotationItem[];
    hasMarginRail: boolean;
  }> = [];

  const getAnnotationsForFragments = (frags: PaginatedFragment[]): PageAnnotationItem[] => {
    if (!includeAnnotations) return [];
    const seen = new Set<string>();
    const list: PageAnnotationItem[] = [];
    for (const f of frags) {
      if (!f.blockId) continue;
      const fragStart = f.charOffset;
      const fragLen = getPlainTextLengthFromHtml(f.html);
      const fragEnd = fragStart + fragLen;
      for (const ann of sortedAnnotated) {
        if (ann.blockId !== f.blockId || seen.has(ann.id)) continue;
        const effectiveEnd = f.splitEnd ? fragEnd + 1 : fragEnd;
        if (ann.endOffset > fragStart && ann.endOffset <= effectiveEnd) {
          seen.add(ann.id);
          list.push({
            annotation: ann,
            number: noteNumberById.get(ann.id) || list.length + 1,
          });
        }
      }
    }
    return list.sort((a, b) => a.number - b.number);
  };

  try {
    const maxPages = 45;
    let pageIndex = 0;

    while ((queue.length > 0 || pageIndex === 0) && pageIndex < maxPages) {
      const pageNum = pageIndex + 1;
      const snapshotQueue = queue.map((q) => ({ ...q }));

      // Run up to 2 passes on a page if margin-rail presence changes available column width
      let useMarginRail = false;
      let chosenResult: {
        placed: PaginatedFragment[];
        remaining: PendingItem[];
        pageNotes: PageAnnotationItem[];
      } | null = null;

      for (let pass = 0; pass < 2; pass++) {
        const localQueue = snapshotQueue.map((q) => ({ ...q }));
        const pageEl = document.createElement('section');
        pageEl.className = 'newspaper-page';
        for (const [k, v] of Object.entries(cssVars)) {
          pageEl.style.setProperty(k, v);
        }

        const headerWrapper = document.createElement('div');
        headerWrapper.innerHTML = buildHeaderHtml(
          article,
          settings,
          readersNote,
          readers,
          pageNum
        );
        while (headerWrapper.firstElementChild) {
          pageEl.appendChild(headerWrapper.firstElementChild);
        }

        const bodyRow = document.createElement('div');
        bodyRow.className = 'np-body-row';

        const columnsEl = document.createElement('div');
        columnsEl.className = `np-columns${settings.typography.textAlign === 'justify' ? ' is-justified' : ''}`;
        bodyRow.appendChild(columnsEl);

        if (useMarginRail) {
          const rail = document.createElement('div');
          rail.className = 'np-margin-rail';
          bodyRow.appendChild(rail);
        }

        pageEl.appendChild(bodyRow);

        const footnotesPlaceholder = document.createElement('div');
        footnotesPlaceholder.className = 'np-page-footnotes';
        footnotesPlaceholder.style.display = 'none';
        pageEl.appendChild(footnotesPlaceholder);

        const footerEl = document.createElement('footer');
        footerEl.className = 'np-page-footer';
        footerEl.innerHTML = `
          <span class="np-footer-url">${escapeHtml(article.url)}</span>
          <span>Page ${pageNum} of 99</span>
          <span class="np-footer-continued">Continued on page ${pageNum + 1} →</span>
        `;
        pageEl.appendChild(footerEl);

        stage.innerHTML = '';
        stage.appendChild(pageEl);

        const pageStyle = getComputedStyle(pageEl);
        const innerHeight =
          pageEl.clientHeight -
          parseFloat(pageStyle.paddingTop) -
          parseFloat(pageStyle.paddingBottom);

        const headerUsed = bodyRow.offsetTop - parseFloat(pageStyle.paddingTop);
        const footerHeight = footerEl.getBoundingClientRect().height + 8;
        const availableBodyHeight = Math.max(80, Math.floor(innerHeight - headerUsed - footerHeight));

        const isSingleCol = settings.columns === 1;
        if (!isSingleCol) {
          columnsEl.style.height = `${availableBodyHeight}px`;
        } else {
          columnsEl.style.height = 'auto';
        }

        const fits = (extraFootnoteReservePx = 0): boolean => {
          const targetH = Math.max(40, availableBodyHeight - extraFootnoteReservePx);
          if (isSingleCol) {
            return columnsEl.getBoundingClientRect().height <= targetH + 1;
          }
          columnsEl.style.height = `${targetH}px`;
          return (
            columnsEl.scrollWidth <= columnsEl.clientWidth + 1.5 &&
            columnsEl.scrollHeight <= targetH + 1.5
          );
        };

        const placed: PaginatedFragment[] = [];

        while (localQueue.length > 0) {
          const next = localQueue[0];
          const fragBase: PaginatedFragment = {
            key: `${next.unit.key}-p${pageNum}-${placed.length}`,
            blockId: next.unit.blockId,
            type: next.unit.type,
            charOffset: next.charOffset,
            splitStart: next.splitStart,
            isFirstParagraph: next.unit.isFirstParagraph,
            html: next.unit.html,
            imageSrc: next.unit.imageSrc,
            imageAlt: next.unit.imageAlt,
            caption: next.unit.caption,
          };

          const domEl = buildFragmentElement(fragBase, settings);
          columnsEl.appendChild(domEl);

          if (fits()) {
            placed.push(fragBase);
            localQueue.shift();

            // Prevent heading from ending up stranded at the very bottom if next block doesn't start
            continue;
          }

          // Did not fit
          domEl.remove();

          // Can we split a paragraph mid-text?
          if (next.unit.type === 'paragraph') {
            const remainingPlain = getPlainTextFromHtml(next.unit.html);
            const wordCuts = getWordCutOffsets(remainingPlain);

            if (wordCuts.length >= 6) {
              let lo = 0;
              let hi = wordCuts.length - 1;
              let bestIdx = -1;

              while (lo <= hi) {
                const mid = (lo + hi) >> 1;
                const cutOffset = wordCuts[mid];
                const { leftHtml } = splitElementHtmlAtOffset(next.unit.html, cutOffset);
                const testFrag: PaginatedFragment = {
                  ...fragBase,
                  splitEnd: true,
                  html: leftHtml,
                };
                const testEl = buildFragmentElement(testFrag, settings);
                columnsEl.appendChild(testEl);

                if (fits()) {
                  bestIdx = mid;
                  lo = mid + 1;
                } else {
                  hi = mid - 1;
                }
                testEl.remove();
              }

              // Avoid tiny 1-3 word splits unless page is still empty
              if (bestIdx >= (placed.length === 0 ? 0 : 4)) {
                const cutOffset = wordCuts[bestIdx];
                const { leftHtml, rightHtml } = splitElementHtmlAtOffset(
                  next.unit.html,
                  cutOffset
                );

                const leftFrag: PaginatedFragment = {
                  ...fragBase,
                  splitEnd: true,
                  html: leftHtml,
                };
                columnsEl.appendChild(buildFragmentElement(leftFrag, settings));
                placed.push(leftFrag);

                let nextOffset = cutOffset;
                while (nextOffset < remainingPlain.length && /\s/.test(remainingPlain[nextOffset])) {
                  nextOffset++;
                }

                localQueue[0] = {
                  unit: {
                    ...next.unit,
                    html: rightHtml,
                  },
                  charOffset: next.charOffset + nextOffset,
                  splitStart: true,
                };
                break;
              }
            }
          }

          // If page still has 0 items and even this single non-paragraph block didn't fit,
          // force place it so pagination never deadlocks.
          if (placed.length === 0) {
            columnsEl.appendChild(domEl);
            placed.push(fragBase);
            localQueue.shift();
          }
          break;
        }

        // Prevent a trailing heading alone at the bottom of a page (unless it's the whole page)
        if (
          placed.length > 1 &&
          localQueue.length > 0 &&
          placed[placed.length - 1].type === 'heading'
        ) {
          const orphanHeading = placed.pop()!;
          columnsEl.lastElementChild?.remove();
          const origUnit = sourceUnits.find((u) => u.key === orphanHeading.blockId);
          if (origUnit) {
            localQueue.unshift({ unit: origUnit, charOffset: 0 });
          }
        }

        // Check footnote height budget if displayMode === 'footnotes'
        let pageNotes = getAnnotationsForFragments(placed);
        if (includeAnnotations && displayMode === 'footnotes' && pageNotes.length > 0) {
          const reservePx = Math.min(120, 18 + pageNotes.length * 16);
          while (!fits(reservePx) && placed.length > 1) {
            const popped = placed.pop()!;
            columnsEl.lastElementChild?.remove();
            const origUnit = sourceUnits.find((u) => u.key === (popped.blockId || popped.key));
            if (origUnit) {
              localQueue.unshift({
                unit: { ...origUnit, html: popped.html },
                charOffset: popped.charOffset,
                splitStart: popped.splitStart,
              });
            }
          }
          pageNotes = getAnnotationsForFragments(placed);
        }

        chosenResult = {
          placed,
          remaining: localQueue,
          pageNotes,
        };

        // If margin-note mode is active and this page actually has notes, re-run with margin rail space reserved
        const needsMarginRail =
          includeAnnotations && displayMode === 'margin' && pageNotes.length > 0;
        if (needsMarginRail && !useMarginRail) {
          useMarginRail = true;
          continue;
        }
        break;
      }

      if (!chosenResult) break;

      pages.push({
        pageNumber: pageNum,
        fragments: chosenResult.placed,
        pageNotes: chosenResult.pageNotes,
        hasMarginRail: useMarginRail,
      });

      queue.splice(0, queue.length, ...chosenResult.remaining);
      pageIndex++;
    }
  } finally {
    stage.remove();
  }

  const totalPages = pages.length;
  return pages.map((p, idx) => ({
    ...p,
    totalPages,
    isFirstPage: idx === 0,
    isLastPage: idx === totalPages - 1,
  }));
}

function getPlainTextFromHtml(html: string): string {
  const div = document.createElement('div');
  div.innerHTML = html;
  div.querySelectorAll('.np-highlight-badge').forEach((el) => el.remove());
  return div.textContent || '';
}

function getPlainTextLengthFromHtml(html: string): number {
  return getPlainTextFromHtml(html).length;
}
