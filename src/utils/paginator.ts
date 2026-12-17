import type {
  ArticleBlock,
  ArticleData,
  LayoutSettings,
} from '../types/newspaper';
import { ensureFontsLoaded, getEffectivePaperSizeMm } from '../data/presets';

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
  maxImgHeightPx?: number;
}

export interface PaginatedPage {
  pageNumber: number;
  totalPages: number;
  isFirstPage: boolean;
  isLastPage: boolean;
  balanceLastPage: boolean;
  columnsHeightPx: number;
  fragments: PaginatedFragment[];
}

export function buildNewspaperCssVars(settings: LayoutSettings): Record<string, string> {
  const { widthMm, heightMm } = getEffectivePaperSizeMm(settings);
  const { margins, columns, columnGap, columnRule, fonts, typography, colors, toggles } =
    settings;

  const mastheadPt = Math.max(20, Math.min(44, Number((widthMm * 0.145).toFixed(1))));
  const headlinePt = Math.max(17, Math.min(34, Number((widthMm * 0.11).toFixed(1))));
  const deckPt = Math.max(9.5, Math.min(14.5, Number((widthMm * 0.046).toFixed(1))));
  const coverMaxMm = Math.max(36, Math.min(82, Number((heightMm * 0.22).toFixed(1))));
  const figureMaxMm = Math.max(36, Math.min(110, Number((heightMm * 0.32).toFixed(1))));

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
  settings: LayoutSettings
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

    const isFirstPara = block.type === 'paragraph' && !seenFirstParagraph;
    if (isFirstPara) seenFirstParagraph = true;

    units.push({
      key: block.id,
      blockId: block.id,
      type: block.type,
      html: block.html,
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
  if (frag.type === 'pullquote') {
    const el = document.createElement('aside');
    el.className = `np-pullquote${settings.columns >= 3 ? ' is-wide' : ''}`;
    el.textContent = `“${frag.html}”`;
    return el;
  }

  if (frag.type === 'figure') {
    const fig = document.createElement('figure');
    const canSpan = settings.columns > 1;
    fig.className = `np-figure${canSpan ? ' can-span' : ''}`;

    const frame = document.createElement('span');
    frame.className = 'np-img-frame';
    const img = document.createElement('img');
    img.src = frag.imageSrc || '';
    img.alt = frag.imageAlt || '';
    if (frag.maxImgHeightPx) {
      img.style.maxHeight = `${frag.maxImgHeightPx}px`;
    }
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

  const wrapper = document.createElement('div');
  wrapper.innerHTML = frag.html;
  const el = (wrapper.firstElementChild as HTMLElement) || wrapper;
  if (frag.splitEnd) {
    el.dataset.splitEnd = 'true';
  }
  if (
    frag.type === 'paragraph' &&
    frag.isFirstParagraph &&
    settings.toggles.dropCap &&
    !frag.splitStart
  ) {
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

  const coverHtml =
    settings.toggles.images && article.coverImage
      ? `<figure class="np-cover-figure">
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
    </div>
  `;

  return html;
}

async function waitForImages(root: HTMLElement): Promise<void> {
  const imgs = Array.from(root.querySelectorAll('img'));
  if (imgs.length === 0) return;

  await Promise.all(
    imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) {
        return img.decode().catch(() => undefined);
      }
      return new Promise<void>((resolve) => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        setTimeout(done, 2500);
      });
    })
  );
}

export async function paginateArticle(params: {
  article: ArticleData;
  settings: LayoutSettings;
}): Promise<PaginatedPage[]> {
  const { article, settings } = params;
  if (typeof document === 'undefined') return [];

  await ensureFontsLoaded(settings);

  const sourceUnits = buildSourceUnits(article, settings);

  // Offscreen unscaled measurement stage (always scale = 1)
  const stage = document.createElement('div');
  stage.style.position = 'fixed';
  stage.style.left = '-99999px';
  stage.style.top = '0';
  stage.style.visibility = 'hidden';
  stage.style.pointerEvents = 'none';
  stage.style.zIndex = '-1';
  stage.style.transform = 'none';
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
    columnsHeightPx: number;
    balanceLastPage: boolean;
  }> = [];

  try {
    const maxPages = 45;
    let pageIndex = 0;

    while ((queue.length > 0 || pageIndex === 0) && pageIndex < maxPages) {
      const pageNum = pageIndex + 1;
      const pageEl = document.createElement('section');
      pageEl.setAttribute('lang', 'en');
      pageEl.className = 'newspaper-page';
      pageEl.dataset.imgGrayscale = String(settings.images.grayscale);
      pageEl.dataset.imgHalftone = String(settings.images.halftone);
      pageEl.dataset.imgWidth = settings.images.widthMode;

      for (const [k, v] of Object.entries(cssVars)) {
        pageEl.style.setProperty(k, v);
      }

      const headerWrapper = document.createElement('div');
      headerWrapper.innerHTML = buildHeaderHtml(article, settings, pageNum);
      while (headerWrapper.firstElementChild) {
        pageEl.appendChild(headerWrapper.firstElementChild);
      }

      const bodyRow = document.createElement('div');
      bodyRow.className = 'np-body-row';

      const columnsEl = document.createElement('div');
      columnsEl.className = `np-columns${
        settings.typography.textAlign === 'justify' ? ' is-justified' : ''
      }`;
      // Remove overflow:hidden during measurement so scrollWidth/scrollHeight reveal true overflow
      columnsEl.style.overflow = 'visible';
      bodyRow.appendChild(columnsEl);
      pageEl.appendChild(bodyRow);

      const footerEl = document.createElement('footer');
      footerEl.className = 'np-page-footer';
      footerEl.innerHTML = `
        <span class="np-footer-url">${escapeHtml(article.url)}</span>
        <span>${settings.toggles.pageNumbers ? `Page ${pageNum} of 99` : ''}</span>
        <span class="np-footer-continued">Continued on page ${pageNum + 1} →</span>
      `;
      pageEl.appendChild(footerEl);

      stage.innerHTML = '';
      stage.appendChild(pageEl);

      // Ensure cover image has decoded dimensions before measuring remaining body height
      await waitForImages(pageEl);

      const pageStyle = getComputedStyle(pageEl);
      const innerWidth = Math.floor(
        pageEl.clientWidth -
          parseFloat(pageStyle.paddingLeft) -
          parseFloat(pageStyle.paddingRight)
      );
      const innerHeight = Math.floor(
        pageEl.clientHeight -
          parseFloat(pageStyle.paddingTop) -
          parseFloat(pageStyle.paddingBottom)
      );

      const headerUsed = bodyRow.offsetTop - parseFloat(pageStyle.paddingTop);
      const footerHeight = Math.ceil(footerEl.getBoundingClientRect().height + 8);
      const availableBodyHeight = Math.max(80, Math.floor(innerHeight - headerUsed - footerHeight));

      const isSingleCol = settings.columns === 1;
      columnsEl.style.width = `${innerWidth}px`;
      if (isSingleCol) {
        columnsEl.style.height = 'auto';
      } else {
        columnsEl.style.height = `${availableBodyHeight}px`;
      }

      const fits = (): boolean => {
        if (isSingleCol) {
          return (
            columnsEl.getBoundingClientRect().height <= availableBodyHeight + 0.5 &&
            columnsEl.scrollWidth <= innerWidth + 0.5
          );
        }
        return (
          columnsEl.scrollWidth <= innerWidth + 0.5 &&
          columnsEl.scrollHeight <= availableBodyHeight + 0.5
        );
      };

      const placed: PaginatedFragment[] = [];

      while (queue.length > 0) {
        const next = queue[0];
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
        if (fragBase.type === 'figure') {
          await waitForImages(domEl);
        }

        if (fits()) {
          placed.push(fragBase);
          queue.shift();
          continue;
        }

        // Did not fit
        domEl.remove();

        // Can we split a paragraph cleanly at a word boundary?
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

              queue[0] = {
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

        // If page is still empty and an oversized figure didn't fit, clamp its height to fit this page
        if (placed.length === 0 && fragBase.type === 'figure') {
          const clampedHeight = Math.max(80, Math.floor(availableBodyHeight * 0.72));
          const clampedFrag: PaginatedFragment = {
            ...fragBase,
            maxImgHeightPx: clampedHeight,
          };
          const clampedEl = buildFragmentElement(clampedFrag, settings);
          columnsEl.appendChild(clampedEl);
          await waitForImages(clampedEl);
          placed.push(clampedFrag);
          queue.shift();
          break;
        }

        // If page still has 0 items and non-figure didn't fit, force-place to avoid deadlock
        if (placed.length === 0) {
          columnsEl.appendChild(domEl);
          placed.push(fragBase);
          queue.shift();
        }
        break;
      }

      // Avoid stranding a heading alone at the bottom of a page
      if (
        placed.length > 1 &&
        queue.length > 0 &&
        placed[placed.length - 1].type === 'heading'
      ) {
        const orphanHeading = placed.pop()!;
        columnsEl.lastElementChild?.remove();
        const origUnit = sourceUnits.find((u) => u.key === orphanHeading.blockId);
        if (origUnit) {
          queue.unshift({ unit: origUnit, charOffset: 0 });
        }
      }

      // Check whether column-fill: balance can be safely applied on the last page without overflow
      let balanceLastPage = false;
      if (queue.length === 0 && !isSingleCol) {
        columnsEl.classList.add('is-balanced');
        balanceLastPage = fits();
        columnsEl.classList.remove('is-balanced');
      }

      pages.push({
        pageNumber: pageNum,
        fragments: placed,
        columnsHeightPx: availableBodyHeight,
        balanceLastPage,
      });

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
  return div.textContent || '';
}
