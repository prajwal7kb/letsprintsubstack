import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Browser } from 'playwright-core';
import { config } from '../config.js';

let cachedBrowser: Browser | null = null;

function findBrowserExecutable(): string | undefined {
  if (config.browserExecutablePath && fs.existsSync(config.browserExecutablePath)) {
    return config.browserExecutablePath;
  }

  const localAppData = process.env.LOCALAPPDATA || '';
  const candidates = [
    // Windows Edge & Chrome
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    localAppData
      ? path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe')
      : '',
    // macOS
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    // Linux
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/microsoft-edge',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

async function getBrowser(): Promise<Browser> {
  if (cachedBrowser && cachedBrowser.isConnected()) {
    return cachedBrowser;
  }

  const executablePath = findBrowserExecutable();
  try {
    cachedBrowser = await chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    return cachedBrowser;
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Could not launch Chromium/Edge for export (${detail}). Set BROWSER_EXECUTABLE_PATH in .env or run "npx playwright install chromium".`
    );
  }
}

async function prepareExportPage(
  html: string,
  options: { widthMm: number; heightMm: number; pngMode?: boolean }
) {
  const browser = await getBrowser();
  const pxWidth = Math.ceil((options.widthMm * 96) / 25.4);
  const pxHeight = Math.ceil((options.heightMm * 96) / 25.4);

  const page = await browser.newPage({
    viewport: { width: pxWidth + 60, height: pxHeight + 60 },
    deviceScaleFactor: options.pngMode ? 2 : 1,
  });

  await page.setContent(html, { waitUntil: 'load', timeout: 20000 });

  if (options.pngMode) {
    await page.evaluate(() => {
      document.body.classList.add('is-png-export');
    });
  }

  // Wait for Google Fonts (bounded timeout so offline environments don't hang)
  await Promise.race([
    page.evaluate(() => document.fonts.ready),
    new Promise((resolve) => setTimeout(resolve, 6000)),
  ]);

  return page;
}

export async function renderPdfFromHtml(
  html: string,
  widthMm: number,
  heightMm: number
): Promise<Buffer> {
  const page = await prepareExportPage(html, { widthMm, heightMm });
  try {
    await page.emulateMedia({ media: 'print' });
    const pdf = await page.pdf({
      preferCSSPageSize: true,
      printBackground: true,
      margin: { top: '0mm', right: '0mm', bottom: '0mm', left: '0mm' },
    });
    return Buffer.from(pdf);
  } finally {
    await page.close();
  }
}

export async function renderPngFromHtml(
  html: string,
  widthMm: number,
  heightMm: number
): Promise<Buffer> {
  const page = await prepareExportPage(html, {
    widthMm,
    heightMm,
    pngMode: true,
  });
  try {
    await page.emulateMedia({ media: 'screen' });
    const pagesCount = await page.locator('.newspaper-page').count();
    if (pagesCount === 1) {
      const single = page.locator('.newspaper-page').first();
      const png = await single.screenshot({ type: 'png' });
      return Buffer.from(png);
    }

    const stack = page.locator('#export-pages-stack');
    const png = await stack.screenshot({ type: 'png' });
    return Buffer.from(png);
  } finally {
    await page.close();
  }
}
