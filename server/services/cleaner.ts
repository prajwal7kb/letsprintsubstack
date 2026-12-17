import * as cheerio from 'cheerio';
import type { AnyNode, Element } from 'domhandler';
import type { ArticleBlock } from '../../src/types/newspaper.js';

const CTA_TEXT_PATTERNS: RegExp[] = [
  /^thanks for reading\b/i,
  /^subscribe(\s+now|\s+for\s+free|\s+to\s+read)?[.!]?$/i,
  /^get\s+more\s+from\b/i,
  /^share\s+this\s+post[.!]?$/i,
  /^leave\s+a\s+comment[.!]?$/i,
  /^join\s+[\d,]+\s+other\s+subscribers/i,
  /^get\s+(the\s+)?substack\s+app/i,
  /^this\s+post\s+is\s+for\s+paid\s+subscribers/i,
  /^upgrade\s+to\s+paid/i,
  /^already\s+a\s+paid\s+subscriber\??/i,
  /^sign\s+in\s+to\s+comment/i,
  /^read\s+more\s+from\b/i,
  /^discover\s+more\s+from\b/i,
  /^recommended\s+for\s+you/i,
  /^you\s+may\s+also\s+like/i,
  /^if\s+you\s+(loved|liked|enjoyed)\s+this\s+(article|post|piece).*other\s+(articles|posts)/i,
  /^(or\s+)?try\s+the\s+button\s+below[.!]?$/i,
  /^click\s+here\s+if\s+you['’]re\s+looking\s+to\s+(upgrade|subscribe)/i,
  /^subscribe$/i,
  /^share$/i,
  /^comment$/i,
  /^restack$/i,
];

const UNWANTED_SELECTORS = [
  'script',
  'style',
  'noscript',
  'iframe',
  'form',
  'button',
  'input',
  'select',
  'textarea',
  'svg',
  // Substack subscribe & CTA widgets
  '.subscription-widget-wrap',
  '.subscription-widget',
  '.subscribe-widget',
  '.subscribe-wrap',
  '.signup-form',
  '.captioned-button-wrap',
  '.button-wrapper',
  '[data-component-name*="Subscribe"]',
  '[data-component-name*="DigestPostEmbed"]',
  '[data-component-name*="Restack"]',
  '[data-component-name*="Comment"]',
  '[data-component-name*="Share"]',
  '[data-component-name*="Paywall"]',
  // Post engagement / footer / recommendations
  '.post-ufi',
  '.like-button-container',
  '.comment-button-container',
  '.share-dialog',
  '.restack-button',
  '.post-footer',
  '.footer-wrap',
  '.comments-section',
  '.discussion-container',
  '#discussion',
  '.author-bio',
  '.publication-bio',
  '.related-posts',
  '.recommendations',
  '.post-preview',
  '.feed-item',
  '.crosspost',
  '.embedded-post-wrap',
  '.embedded-publication-wrap',
  '.native-video-embed',
  '.audio-embed',
  '.podcast-embed',
  '.poll-embed',
  '.spotify-embed',
  '.youtube-wrap',
  '.vimeo-wrap',
  '.button-container',
  '.share-button',
  '.restack-wrap',
  '.image-link-expand',
  // Paywalls
  '.paywall',
  '.paywall-wrap',
  '.paywall-cta',
  '.paywall-jump',
  '[class*="paywall"]',
  // Social embeds
  '.twitter-tweet',
  'blockquote.twitter-tweet',
  '.tweet',
  '.instagram-media',
  '.tiktok-embed',
  // Hidden / aria-hidden decorative widgets
  '[aria-hidden="true"]',
  '[style*="display: none"]',
  '[style*="display:none"]',
];

export interface CleanedArticleBody {
  bodyHtml: string;
  blocks: ArticleBlock[];
  detectedPaywall: boolean;
  imageUrls: string[];
}

export function normalizeText(raw: string): string {
  return raw
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[ \t\r\n]+/g, ' ')
    .trim();
}

function isTrackingOrSpacerImage(el: cheerio.Cheerio<Element>): boolean {
  const src = (el.attr('src') || el.attr('data-src') || '').trim();
  if (!src) return true;
  if (/pixel|track|beacon|analytics|\/open\?|substack\.com\/api\/v1\/email/i.test(src)) {
    return true;
  }
  if (/^data:image\/gif;base64,R0lGOD/i.test(src)) {
    return true;
  }
  const width = Number(el.attr('width'));
  const height = Number(el.attr('height'));
  if ((width === 1 || width === 0) && (height === 1 || height === 0)) {
    return true;
  }
  return false;
}

function pickBestImageSrc($img: cheerio.Cheerio<Element>, baseUrl?: string): string {
  let src =
    $img.attr('data-src') ||
    $img.attr('src') ||
    '';

  if (!src) {
    const srcset = $img.attr('srcset');
    if (srcset) {
      const candidates = srcset
        .split(',')
        .map((part) => part.trim().split(/\s+/)[0])
        .filter(Boolean);
      src = candidates[candidates.length - 1] || '';
    }
  }

  src = src.trim();
  if (!src) return '';

  // Unwrap Substack CDN proxy slightly or keep high-res HTTPS URL
  if (src.startsWith('//')) {
    src = `https:${src}`;
  } else if (src.startsWith('/') && baseUrl) {
    try {
      src = new URL(src, baseUrl).toString();
    } catch {
      // ignore invalid relative URL
    }
  }
  return src;
}

function shouldStripTextAsCta(text: string): boolean {
  const clean = normalizeText(text);
  if (!clean) return false;
  return CTA_TEXT_PATTERNS.some((pattern) => pattern.test(clean));
}

function sanitizeInlineHtml($: cheerio.CheerioAPI, node: Element, baseUrl?: string): string {
  const $clone = $(node).clone();

  // Convert footnote anchors to clean sup refs
  $clone.find('a.footnote-anchor').each((_, a) => {
    const $a = $(a);
    const num = normalizeText($a.text());
    const id = $a.attr('id') || '';
    const href = $a.attr('href') || '#';
    $a.replaceWith(`<sup class="fn-ref-wrap"><a class="fn-ref" href="${href}"${id ? ` id="${id}"` : ''}>${num}</a></sup>`);
  });

  // Clean all remaining links
  $clone.find('a').each((_, a) => {
    const $a = $(a);
    const href = ($a.attr('href') || '').trim();
    const isFootnoteRef = $a.hasClass('fn-ref');
    for (const attr of Object.keys(a.attribs || {})) {
      if (attr !== 'href' && !(isFootnoteRef && (attr === 'class' || attr === 'id'))) {
        $a.removeAttr(attr);
      }
    }
    if (href.startsWith('/') && baseUrl) {
      try {
        $a.attr('href', new URL(href, baseUrl).toString());
      } catch {
        // leave as is
      }
    }
    if (!$a.hasClass('fn-ref')) {
      $a.attr('target', '_blank');
      $a.attr('rel', 'noopener noreferrer');
    }
  });

  // Strip unnecessary attributes from inline elements
  const allowedInline = new Set(['a', 'strong', 'b', 'em', 'i', 'u', 's', 'code', 'br', 'sup', 'sub', 'span']);
  $clone.find('*').each((_, el) => {
    const tag = el.tagName?.toLowerCase() || '';
    if (!allowedInline.has(tag)) {
      $(el).replaceWith($(el).contents());
      return;
    }
    if (tag === 'span') {
      // Unwrap plain spans without semantic meaning
      $(el).replaceWith($(el).contents());
      return;
    }
    if (tag !== 'a' && tag !== 'sup') {
      for (const attr of Object.keys(el.attribs || {})) {
        $(el).removeAttr(attr);
      }
    }
  });

  return ($clone.html() || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanArticleHtml(rawHtml: string, baseUrl?: string): CleanedArticleBody {
  const $ = cheerio.load(`<div id="clean-root">${rawHtml || ''}</div>`);
  const $root = $('#clean-root');

  let detectedPaywall = false;
  const rawLower = $root.text().toLowerCase();
  if (
    $root.find('.paywall, .paywall-wrap, [class*="paywall"]').length > 0 ||
    rawLower.includes('this post is for paid subscribers') ||
    rawLower.includes('upgrade to paid')
  ) {
    detectedPaywall = true;
  }

  // Extract Substack footnotes before stripping divs
  const footnoteItems: Array<{ num: string; html: string; text: string }> = [];
  $root.find('.footnote').each((_, el) => {
    const $fn = $(el);
    const num = normalizeText($fn.find('.footnote-number').first().text()) || String(footnoteItems.length + 1);
    const $content = $fn.find('.footnote-content').first();
    const contentEl = ($content.length ? $content.get(0) : el) as Element;
    if ($content.length === 0) {
      $fn.find('.footnote-number').remove();
    }
    const html = sanitizeInlineHtml($, contentEl, baseUrl);
    const text = normalizeText($content.length ? $content.text() : $fn.text());
    if (text) {
      footnoteItems.push({ num, html, text });
    }
    $fn.remove();
  });

  // Remove unwanted Substack widgets, forms, buttons, embeds, paywalls, scripts
  for (const selector of UNWANTED_SELECTORS) {
    $root.find(selector).remove();
  }

  // Remove spacer / tracking images
  $root.find('img').each((_, img) => {
    const $img = $(img);
    if (isTrackingOrSpacerImage($img)) {
      $img.remove();
    }
  });

  // Normalize Substack captioned image blocks and standalone images
  const imageUrlSet = new Set<string>();
  const blocks: ArticleBlock[] = [];
  let blockCounter = 0;

  const nextId = () => `block-${blockCounter++}`;

  const pushBlock = (block: Omit<ArticleBlock, 'id'>) => {
    blocks.push({ id: nextId(), ...block });
  };

  const processElement = (node: AnyNode) => {
    if (node.type !== 'tag') {
      if (node.type === 'text') {
        const txt = normalizeText(node.data || '');
        if (txt && !shouldStripTextAsCta(txt)) {
          pushBlock({
            type: 'paragraph',
            html: txt,
            text: txt,
          });
        }
      }
      return;
    }

    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    const $el = $(el);

    // Handle Substack image containers or <figure>
    if (
      tag === 'figure' ||
      $el.hasClass('captioned-image-container') ||
      $el.hasClass('image2-inset')
    ) {
      const $img = $el.find('img').first();
      if ($img.length && !isTrackingOrSpacerImage($img)) {
        const src = pickBestImageSrc($img, baseUrl);
        if (src) {
          imageUrlSet.add(src);
          const alt = normalizeText($img.attr('alt') || '');
          const $cap = $el.find('figcaption').first();
          const caption = $cap.length ? normalizeText($cap.text()) : '';
          pushBlock({
            type: 'figure',
            imageSrc: src,
            imageAlt: alt,
            caption: caption || undefined,
            html: caption
              ? `<figure><img src="${src}" alt="${escapeHtmlAttr(alt)}" /><figcaption>${escapeHtmlText(caption)}</figcaption></figure>`
              : `<figure><img src="${src}" alt="${escapeHtmlAttr(alt)}" /></figure>`,
            text: caption || alt,
          });
        }
      }
      return;
    }

    if (tag === 'img') {
      if (!isTrackingOrSpacerImage($el)) {
        const src = pickBestImageSrc($el, baseUrl);
        if (src) {
          imageUrlSet.add(src);
          const alt = normalizeText($el.attr('alt') || '');
          pushBlock({
            type: 'figure',
            imageSrc: src,
            imageAlt: alt,
            html: `<figure><img src="${src}" alt="${escapeHtmlAttr(alt)}" /></figure>`,
            text: alt,
          });
        }
      }
      return;
    }

    if (tag === 'hr') {
      pushBlock({ type: 'hr', html: '<hr />', text: '' });
      return;
    }

    if (/^h[1-6]$/.test(tag)) {
      const text = normalizeText($el.text());
      if (!text || shouldStripTextAsCta(text)) return;
      const level = Math.max(2, Math.min(6, Number(tag[1])));
      const html = sanitizeInlineHtml($, el, baseUrl);
      if (!html) return;
      pushBlock({
        type: 'heading',
        level,
        html: `<h${level}>${html}</h${level}>`,
        text,
      });
      return;
    }

    if (tag === 'blockquote') {
      const text = normalizeText($el.text());
      if (!text || shouldStripTextAsCta(text)) return;
      // Handle nested paragraphs inside blockquote cleanly
      const parts: string[] = [];
      const $ps = $el.find('p');
      if ($ps.length > 0) {
        $ps.each((_, p) => {
          const pHtml = sanitizeInlineHtml($, p, baseUrl);
          if (pHtml) parts.push(`<p>${pHtml}</p>`);
        });
      } else {
        const inner = sanitizeInlineHtml($, el, baseUrl);
        if (inner) parts.push(`<p>${inner}</p>`);
      }
      if (parts.length === 0) return;
      pushBlock({
        type: 'blockquote',
        html: `<blockquote>${parts.join('')}</blockquote>`,
        text,
      });
      return;
    }

    if (tag === 'ul' || tag === 'ol') {
      const itemsHtml: string[] = [];
      const itemsText: string[] = [];
      $el.children('li').each((_, li) => {
        const liText = normalizeText($(li).text());
        if (!liText || shouldStripTextAsCta(liText)) return;
        const liHtml = sanitizeInlineHtml($, li, baseUrl);
        if (liHtml) {
          itemsHtml.push(`<li>${liHtml}</li>`);
          itemsText.push(liText);
        }
      });
      if (itemsHtml.length === 0) return;
      pushBlock({
        type: 'list',
        ordered: tag === 'ol',
        html: `<${tag}>${itemsHtml.join('')}</${tag}>`,
        text: itemsText.join('\n'),
      });
      return;
    }

    if (tag === 'p') {
      // Extract any inline images inside <p> as figure blocks
      const $imgs = $el.find('img');
      if ($imgs.length > 0) {
        $imgs.each((_, img) => processElement(img));
        $imgs.remove();
      }

      const text = normalizeText($el.text());
      if (!text || shouldStripTextAsCta(text)) return;

      // Strip paragraphs that are solely an action button/link like "Subscribe"
      if ($el.children('a').length === 1 && $el.text().trim() === $el.children('a').first().text().trim()) {
        if (shouldStripTextAsCta($el.text())) return;
      }

      const html = sanitizeInlineHtml($, el, baseUrl);
      if (!html) return;
      pushBlock({
        type: 'paragraph',
        html: `<p>${html}</p>`,
        text,
      });
      return;
    }

    if (tag === 'pre') {
      const text = $el.text().trim();
      if (!text) return;
      pushBlock({
        type: 'paragraph',
        html: `<pre><code>${escapeHtmlText(text)}</code></pre>`,
        text,
      });
      return;
    }

    // Recurse into wrapper divs/sections/articles
    $el.contents().each((_, child) => processElement(child));
  };

  $root.contents().each((_, child) => processElement(child));

  // Trim trailing CTA/empty hr blocks
  while (blocks.length > 0 && blocks[blocks.length - 1].type === 'hr') {
    blocks.pop();
  }

  // Append cleaned footnotes section if present
  if (footnoteItems.length > 0) {
    const listHtml = footnoteItems
      .map(
        (fn) =>
          `<li id="fn-${escapeHtmlAttr(fn.num)}" value="${escapeHtmlAttr(fn.num)}">${fn.html}</li>`
      )
      .join('');
    pushBlock({
      type: 'footnotes',
      html: `<section class="article-footnotes"><h4>Notes</h4><ol>${listHtml}</ol></section>`,
      text: footnoteItems.map((fn) => `${fn.num}. ${fn.text}`).join('\n'),
    });
  }

  const bodyHtml = blocks.map((b) => b.html).join('\n');

  return {
    bodyHtml,
    blocks,
    detectedPaywall,
    imageUrls: Array.from(imageUrlSet),
  };
}

export function escapeHtmlText(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeHtmlAttr(str: string): string {
  return escapeHtmlText(str).replace(/"/g, '&quot;');
}

export async function fetchImageAsDataUri(imageUrl: string): Promise<string> {
  if (!imageUrl || imageUrl.startsWith('data:')) return imageUrl;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(imageUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
      },
    });
    if (!res.ok) return imageUrl;

    const contentType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!contentType.startsWith('image/')) {
      return imageUrl;
    }

    const arrayBuf = await res.arrayBuffer();
    if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > 8 * 1024 * 1024) {
      return imageUrl;
    }

    const base64 = Buffer.from(arrayBuf).toString('base64');
    return `data:${contentType};base64,${base64}`;
  } catch {
    return imageUrl;
  } finally {
    clearTimeout(timer);
  }
}

export async function inlineArticleImages(
  blocks: ArticleBlock[],
  coverImage: string | null
): Promise<{ blocks: ArticleBlock[]; coverImage: string | null; bodyHtml: string }> {
  const urlsToFetch = new Set<string>();
  if (coverImage) urlsToFetch.add(coverImage);
  for (const b of blocks) {
    if (b.imageSrc) urlsToFetch.add(b.imageSrc);
  }

  const urlMap = new Map<string, string>();
  const urlList = Array.from(urlsToFetch);

  // Bounded concurrency of 5 image fetches
  const concurrency = 5;
  for (let i = 0; i < urlList.length; i += concurrency) {
    const batch = urlList.slice(i, i + concurrency);
    const results = await Promise.all(
      batch.map(async (u) => {
        const dataUri = await fetchImageAsDataUri(u);
        return [u, dataUri] as const;
      })
    );
    for (const [orig, resolved] of results) {
      urlMap.set(orig, resolved);
    }
  }

  const nextCover = coverImage ? urlMap.get(coverImage) || coverImage : null;
  const nextBlocks = blocks.map((block) => {
    if (block.type !== 'figure' || !block.imageSrc) return block;
    const resolvedSrc = urlMap.get(block.imageSrc) || block.imageSrc;
    const altAttr = escapeHtmlAttr(block.imageAlt || '');
    const nextHtml = block.caption
      ? `<figure><img src="${resolvedSrc}" alt="${altAttr}" /><figcaption>${escapeHtmlText(block.caption)}</figcaption></figure>`
      : `<figure><img src="${resolvedSrc}" alt="${altAttr}" /></figure>`;
    return {
      ...block,
      imageSrc: resolvedSrc,
      html: nextHtml,
    };
  });

  return {
    coverImage: nextCover,
    blocks: nextBlocks,
    bodyHtml: nextBlocks.map((b) => b.html).join('\n'),
  };
}
