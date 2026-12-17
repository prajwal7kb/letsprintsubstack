import newspaperCss from '../styles/newspaper.css?raw';
import type { LayoutSettings } from '../types/newspaper';
import { getEffectivePaperSizeMm } from '../data/presets';

export function buildExportHtmlDocument(settings: LayoutSettings): {
  html: string;
  widthMm: number;
  heightMm: number;
} {
  const printRoot = document.getElementById('newspaper-print-root');
  if (!printRoot) {
    throw new Error('Preview is not ready for export.');
  }

  // Extract the exact rendered .newspaper-page DOM nodes directly from the live preview
  const pageNodes = Array.from(printRoot.querySelectorAll('.newspaper-page'));
  if (pageNodes.length === 0) {
    throw new Error('No rendered pages found to export.');
  }

  const pagesMarkup = pageNodes.map((el) => el.outerHTML).join('\n');
  const { widthMm, heightMm } = getEffectivePaperSizeMm(settings);
  const googleFontsHref =
    document
      .getElementById('letsprintsubstack-google-fonts')
      ?.getAttribute('href') ||
    'https://fonts.googleapis.com/css2?family=Abril+Fatface&family=EB+Garamond:ital,wght@0,400..700;1,400..700&family=Inter:wght@400;500;600;700&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Lora:ital,wght@0,400..700;1,400..700&family=Merriweather:ital,wght@0,300;0,400;0,700;0,900;1,300;1,400;1,700&family=Old+Standard+TT:ital,wght@0,400;0,700;1,400&family=Oswald:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,400..900;1,400..900&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&family=UnifrakturCook:wght@700&display=swap';

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>letsprintsubstack</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="${googleFontsHref}" />
    <style>
      @page {
        size: ${widthMm}mm ${heightMm}mm;
        margin: 0;
      }

      *, *::before, *::after {
        box-sizing: border-box;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      html, body {
        margin: 0;
        padding: 0;
        background: transparent;
      }

      body.is-png-export {
        background: #d4d4d4;
        display: flex;
        justify-content: center;
        padding: 20px;
      }

      body.is-png-export #export-pages-stack {
        display: flex;
        flex-direction: column;
        gap: 20px;
      }

      body.is-png-export .newspaper-page {
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.22);
      }

      ${newspaperCss}
    </style>
  </head>
  <body>
    <div id="export-pages-stack">
      ${pagesMarkup}
    </div>
  </body>
</html>`;

  return { html, widthMm, heightMm };
}

export function injectDynamicPageRuleForPrint(settings: LayoutSettings): void {
  const { widthMm, heightMm } = getEffectivePaperSizeMm(settings);
  let styleEl = document.getElementById('letsprintsubstack-dynamic-page-rule');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'letsprintsubstack-dynamic-page-rule';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `@page { size: ${widthMm}mm ${heightMm}mm; margin: 0; }`;
}
