import * as cheerio from 'cheerio';
import { Readability } from '@mozilla/readability';
import { JSDOM } from 'jsdom';
import type { ArticleData } from '../../src/types/newspaper.js';
import { cleanArticleHtml, inlineArticleImages, normalizeText } from './cleaner.js';

export class FetchPostError extends Error {
  code: 'INVALID_URL' | 'NOT_FOUND' | 'PRIVATE_POST' | 'NETWORK_ERROR' | 'PARSE_ERROR';
  statusCode: number;

  constructor(
    message: string,
    code: FetchPostError['code'],
    statusCode = 400
  ) {
    super(message);
    this.name = 'FetchPostError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

interface ParsedSubstackUrl {
  cleanUrl: string;
  origin: string;
  publicationSubdomain: string | null;
  slug: string | null;
  apiUrlCandidates: string[];
}

const REQUEST_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

export function normalizeAndParseUrl(rawInput: string): ParsedSubstackUrl {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) {
    throw new FetchPostError('Please paste a Substack post URL.', 'INVALID_URL', 400);
  }

  let withProtocol = trimmed;
  if (!/^https?:\/\//i.test(withProtocol)) {
    withProtocol = `https://${withProtocol}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    throw new FetchPostError(
      'That does not look like a valid URL. Example: https://publication.substack.com/p/post-slug',
      'INVALID_URL',
      400
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new FetchPostError('Only http and https URLs are supported.', 'INVALID_URL', 400);
  }

  // Strip all query parameters (e.g. ?r=..., &utm_campaign=...) and hash fragments
  parsed.search = '';
  parsed.hash = '';
  if (parsed.pathname.length > 1) {
    parsed.pathname = parsed.pathname.replace(/\/+$/, '');
  }

  const cleanUrl = parsed.toString();
  const host = parsed.hostname.toLowerCase();

  if (!parsed.pathname || parsed.pathname === '/') {
    throw new FetchPostError(
      'Please paste the URL of a specific Substack post (usually ending in /p/post-slug), not the publication homepage.',
      'INVALID_URL',
      400
    );
  }

  let publicationSubdomain: string | null = null;
  let slug: string | null = null;
  const apiUrlCandidates: string[] = [];

  // Handle open.substack.com/pub/{pub}/p/{slug}
  const openMatch = parsed.pathname.match(/^\/pub\/([^/]+)\/p\/([^/]+)/i);
  if (host === 'open.substack.com' && openMatch) {
    publicationSubdomain = openMatch[1];
    slug = openMatch[2];
    const canonical = `https://${publicationSubdomain}.substack.com/p/${slug}`;
    apiUrlCandidates.push(`https://${publicationSubdomain}.substack.com/api/v1/posts/${slug}`);
    return {
      cleanUrl: canonical,
      origin: `https://${publicationSubdomain}.substack.com`,
      publicationSubdomain,
      slug,
      apiUrlCandidates,
    };
  }

  // Standard *.substack.com/p/{slug}
  const postMatch = parsed.pathname.match(/\/p\/([^/]+)/i);
  if (postMatch) {
    slug = postMatch[1];
  }

  if (host.endsWith('.substack.com') && host !== 'www.substack.com' && host !== 'substack.com') {
    publicationSubdomain = host.slice(0, -'.substack.com'.length);
    if (slug) {
      apiUrlCandidates.push(`https://${publicationSubdomain}.substack.com/api/v1/posts/${slug}`);
    }
  } else if (slug) {
    // Custom domain Substack often exposes /api/v1/posts/{slug} on the custom domain directly
    apiUrlCandidates.push(`${parsed.origin}/api/v1/posts/${slug}`);
  }

  return {
    cleanUrl,
    origin: parsed.origin,
    publicationSubdomain,
    slug,
    apiUrlCandidates,
  };
}

async function fetchWithTimeout(
  url: string,
  accept: string,
  timeoutMs = 15000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        ...REQUEST_HEADERS,
        Accept: accept,
      },
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new FetchPostError(
        'Timed out while connecting to Substack. Please try again.',
        'NETWORK_ERROR',
        504
      );
    }
    throw new FetchPostError(
      'Network error while fetching the post. Check your internet connection and the URL.',
      'NETWORK_ERROR',
      502
    );
  } finally {
    clearTimeout(timer);
  }
}

interface SubstackApiPost {
  title?: string;
  subtitle?: string;
  description?: string;
  post_date?: string;
  cover_image?: string | null;
  body_html?: string | null;
  audience?: string;
  has_full_access?: boolean;
  canonical_url?: string;
  publication?: { name?: string };
  publishedBylines?: Array<{
    name?: string;
    publicationUsers?: Array<{
      publication?: { name?: string };
    }>;
  }>;
}

function formatPublicationFallback(subdomain: string | null, origin: string): string {
  if (subdomain) {
    return subdomain
      .split(/[-_]+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }
  try {
    return new URL(origin).hostname.replace(/^www\./, '');
  } catch {
    return 'Substack';
  }
}

async function fetchPublicationNameFromPage(pageUrl: string): Promise<string | null> {
  try {
    const res = await fetchWithTimeout(pageUrl, 'text/html', 8000);
    if (!res.ok) return null;
    const html = await res.text();
    const $ = cheerio.load(html);
    const ogSite =
      normalizeText($('meta[property="og:site_name"]').attr('content') || '') ||
      normalizeText($('.publication-name').first().text());
    return ogSite || null;
  } catch {
    return null;
  }
}

function extractUrlsMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  // Substack CDN URLs often encode the underlying S3 image URL at the end
  const tailA = a.split('/').pop()?.split('?')[0];
  const tailB = b.split('/').pop()?.split('?')[0];
  return Boolean(tailA && tailB && tailA === tailB);
}

async function tryFetchViaApi(parsed: ParsedSubstackUrl): Promise<ArticleData | null> {
  for (const apiUrl of parsed.apiUrlCandidates) {
    let res: Response;
    try {
      res = await fetchWithTimeout(apiUrl, 'application/json');
    } catch {
      continue;
    }

    if (res.status === 404) continue;
    if (res.status === 401 || res.status === 403) {
      // Could be private, or Cloudflare on API; allow HTML fallback to confirm
      continue;
    }
    if (!res.ok) continue;

    let data: SubstackApiPost;
    try {
      data = (await res.json()) as SubstackApiPost;
    } catch {
      continue;
    }

    if (!data || typeof data !== 'object' || !data.body_html) {
      continue;
    }

    const authorNames = Array.isArray(data.publishedBylines)
      ? data.publishedBylines.map((b) => normalizeText(b.name || '')).filter(Boolean)
      : [];

    let pubName =
      normalizeText(data.publication?.name || '') ||
      normalizeText(data.publishedBylines?.[0]?.publicationUsers?.[0]?.publication?.name || '');

    if (!pubName) {
      pubName =
        (await fetchPublicationNameFromPage(parsed.cleanUrl)) ||
        formatPublicationFallback(parsed.publicationSubdomain, parsed.origin);
    }

    const cleaned = cleanArticleHtml(data.body_html, parsed.cleanUrl);
    const isPaywalled =
      cleaned.detectedPaywall ||
      (data.audience === 'only_paid' && data.has_full_access !== true);

    let coverImage = data.cover_image || null;
    let coverCaption: string | undefined;
    const blocks = [...cleaned.blocks];

    if (coverImage && blocks[0]?.type === 'figure' && extractUrlsMatch(coverImage, blocks[0].imageSrc)) {
      coverCaption = blocks[0].caption;
      blocks.shift();
    }

    const inlined = await inlineArticleImages(blocks, coverImage);

    return {
      url: parsed.cleanUrl,
      title: normalizeText(data.title || 'Untitled Post'),
      subtitle: normalizeText(data.subtitle || ''),
      authorName: authorNames.length > 0 ? authorNames.join(', ') : pubName,
      publicationName: pubName,
      postDate: data.post_date || '',
      coverImage: inlined.coverImage,
      coverCaption,
      blocks: inlined.blocks,
      bodyHtml: inlined.bodyHtml,
      isPaywalled,
      sourceMethod: 'api',
    };
  }

  return null;
}

function parseJsonLd($: cheerio.CheerioAPI): {
  title?: string;
  author?: string;
  datePublished?: string;
  publisher?: string;
} {
  const result: {
    title?: string;
    author?: string;
    datePublished?: string;
    publisher?: string;
  } = {};

  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const parsed = JSON.parse($(el).text());
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        if (!result.title && typeof item.headline === 'string') {
          result.title = item.headline;
        }
        if (!result.datePublished && typeof item.datePublished === 'string') {
          result.datePublished = item.datePublished;
        }
        if (!result.publisher && item.publisher?.name) {
          result.publisher = String(item.publisher.name);
        }
        if (!result.author && item.author) {
          if (Array.isArray(item.author)) {
            result.author = item.author.map((a: { name?: string }) => a?.name).filter(Boolean).join(', ');
          } else if (typeof item.author.name === 'string') {
            result.author = item.author.name;
          }
        }
      }
    } catch {
      // ignore invalid JSON-LD
    }
  });

  return result;
}

async function fetchViaHtml(parsed: ParsedSubstackUrl): Promise<ArticleData> {
  const res = await fetchWithTimeout(parsed.cleanUrl, 'text/html,application/xhtml+xml');

  if (res.status === 404) {
    throw new FetchPostError(
      'Post not found (404). Please double-check the Substack URL.',
      'NOT_FOUND',
      404
    );
  }
  if (res.status === 401 || res.status === 403) {
    throw new FetchPostError(
      'This post is private or access-restricted and cannot be read.',
      'PRIVATE_POST',
      res.status
    );
  }
  if (!res.ok) {
    throw new FetchPostError(
      `Substack returned an unexpected response (HTTP ${res.status}).`,
      'NETWORK_ERROR',
      502
    );
  }

  const html = await res.text();
  const $ = cheerio.load(html);
  const jsonLd = parseJsonLd($);

  const pageTextLower = $('body').text().toLowerCase();
  if (
    pageTextLower.includes('this post is private') ||
    pageTextLower.includes('only visible to invited') ||
    (pageTextLower.includes('sign in to read') && $('.body.markup').length === 0)
  ) {
    throw new FetchPostError(
      'This post is private and requires signing in to view.',
      'PRIVATE_POST',
      403
    );
  }

  const title =
    normalizeText($('h1.post-title').first().text()) ||
    normalizeText(jsonLd.title || '') ||
    normalizeText($('meta[property="og:title"]').attr('content') || '') ||
    normalizeText($('title').first().text()) ||
    'Untitled Post';

  const subtitle =
    normalizeText($('h3.subtitle').first().text()) ||
    normalizeText($('.post-header .subtitle').first().text()) ||
    normalizeText($('meta[property="og:description"]').attr('content') || '');

  const publicationName =
    normalizeText($('meta[property="og:site_name"]').attr('content') || '') ||
    normalizeText(jsonLd.publisher || '') ||
    normalizeText($('.publication-name').first().text()) ||
    formatPublicationFallback(parsed.publicationSubdomain, parsed.origin);

  const bylineLinks = $('.byline-wrapper a[href*="/@"], .post-meta a[href*="/@"], .pencraft a[href*="/@"]')
    .map((_, el) => normalizeText($(el).text()))
    .get()
    .filter(Boolean);

  const authorName =
    (bylineLinks.length > 0 ? Array.from(new Set(bylineLinks)).join(', ') : '') ||
    normalizeText(jsonLd.author || '') ||
    normalizeText($('meta[name="author"]').attr('content') || '') ||
    publicationName;

  const postDate =
    $('meta[property="article:published_time"]').attr('content') ||
    jsonLd.datePublished ||
    $('time[datetime]').first().attr('datetime') ||
    '';

  let coverImage: string | null =
    $('meta[property="og:image"]').attr('content')?.trim() ||
    null;

  if (coverImage && /substack-app-icon|favicon|substack\.com\/img\/substack/i.test(coverImage)) {
    coverImage = null;
  }

  const hasPaywallMarker =
    $('.paywall, .paywall-wrap, [class*="paywall"]').length > 0 ||
    pageTextLower.includes('this post is for paid subscribers') ||
    pageTextLower.includes('upgrade to paid');

  // Prefer Substack's semantic article markup container via cheerio first
  const $markup = $('.available-content .body.markup, .body.markup, article .available-content').first();
  let rawBodyHtml = $markup.length ? $markup.html() || '' : '';
  let sourceMethod: ArticleData['sourceMethod'] = 'html-cheerio';

  if (!rawBodyHtml || normalizeText($markup.text()).length < 40) {
    // Fallback to Mozilla Readability for custom domains / unfamiliar layouts
    const dom = new JSDOM(html, { url: parsed.cleanUrl });
    const reader = new Readability(dom.window.document);
    const parsedDoc = reader.parse();
    if (parsedDoc?.content) {
      rawBodyHtml = parsedDoc.content;
      sourceMethod = 'html-readability';
    }
  }

  if (!rawBodyHtml) {
    throw new FetchPostError(
      'Could not extract article content from this page. It may be private or not a Substack post.',
      'PARSE_ERROR',
      422
    );
  }

  const cleaned = cleanArticleHtml(rawBodyHtml, parsed.cleanUrl);
  if (cleaned.blocks.length === 0) {
    throw new FetchPostError(
      'No readable article paragraphs were found on this page.',
      'PARSE_ERROR',
      422
    );
  }

  let coverCaption: string | undefined;
  const blocks = [...cleaned.blocks];
  if (coverImage && blocks[0]?.type === 'figure' && extractUrlsMatch(coverImage, blocks[0].imageSrc)) {
    coverCaption = blocks[0].caption;
    blocks.shift();
  }

  const inlined = await inlineArticleImages(blocks, coverImage);

  return {
    url: parsed.cleanUrl,
    title,
    subtitle: subtitle === title ? '' : subtitle,
    authorName,
    publicationName,
    postDate,
    coverImage: inlined.coverImage,
    coverCaption,
    blocks: inlined.blocks,
    bodyHtml: inlined.bodyHtml,
    isPaywalled: hasPaywallMarker || cleaned.detectedPaywall,
    sourceMethod,
  };
}

export async function fetchSubstackPost(rawUrl: string): Promise<ArticleData> {
  const parsed = normalizeAndParseUrl(rawUrl);

  const apiArticle = await tryFetchViaApi(parsed);
  if (apiArticle) {
    return apiArticle;
  }

  return fetchViaHtml(parsed);
}
