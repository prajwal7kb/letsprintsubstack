# letsprintsubstack

**Let's Print Substack** — *read it, mark it, print it.*

Turn any single Substack post into a clean, print-ready newspaper broadsheet with zero filler headlines, dual-reader annotations (for Prajwal & Nafisa), link/`.json` sharing with conflict-free annotation merging, and exact WYSIWYG PDF/PNG export.

## Features

- **Article-only fetching & cleaning**: Extracts via Substack's `/api/v1/posts/{slug}` endpoint (with HTML + Cheerio / Mozilla Readability fallback for custom domains), strips query tracking params, removes subscribe CTAs, recommendations, widgets, iframes, and tracking pixels, and inlines images as base64.
- **Broadsheet layout engine**: Editable masthead with double rules, source line (`From {Publication} on Substack`), headline/deck/byline, 1–6 CSS multi-columns, drop caps, automatic pull quotes, column/full-width figures with italic captions, multi-page pagination with page numbers, and `Continued on page X` lines.
- **6 Presets & full customization**: Classic Broadsheet, Vintage Gazette, Modern Tabloid, Minimal Editorial, Literary Journal, and Dark Mode Newspaper — plus custom paper sizes (`mm`/`in`), orientation, margins, Google Fonts, colors, paper grain texture, grayscale/halftone image filters, and `localStorage`/JSON custom presets.
- **Two-reader annotations**: Switch between **Prajwal** and **Nafisa** (editable names & ink colors), select text to highlight and attach notes, toggle between margin notes and bottom-of-page footnotes, add a top Reader's Note box, and toggle whether annotations appear in exports.
- **Sharing & merging**: Generate a share link (`/?share={id}`) or download a `.json` bundle, then import/merge partner annotations without overwriting each other.
- **WYSIWYG PDF, PNG & Print**: Uses Playwright (`playwright-core`) on the backend with the exact preview HTML/CSS and `@page` sizing for vector PDFs with selectable text and embedded fonts.

## Prerequisites

- Node.js 20+ and npm
- Microsoft Edge, Google Chrome, or Playwright Chromium (for backend PDF/PNG export)

## Setup & Run

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure environment variables:

   ```bash
   cp .env.example .env
   ```

   Optional `.env` settings:
   - `PORT` (default: `3001`)
   - `CLIENT_ORIGIN` (default: `http://localhost:5173`)
   - `SHARE_DATA_DIR` (default: `./server/data/shares`)
   - `BROWSER_EXECUTABLE_PATH` (optional path to Chrome/Edge if not auto-detected)

3. Start the development servers (Vite frontend + Express backend):

   ```bash
   npm run dev
   ```

   Open `http://localhost:5173` in your browser.

4. Build and run for production:

   ```bash
   npm run build
   npm start
   ```

   The production server serves both the API and the built frontend on `http://localhost:3001`.
