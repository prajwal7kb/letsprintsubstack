import type {
  LayoutSettings,
  MastheadConfig,
  MeasurementUnit,
  PaperSizeId,
  PresetDefinition,
} from '../types/newspaper';

export interface FontOption {
  label: string;
  value: string;
  category: 'blackletter' | 'serif' | 'display' | 'sans';
}

export const GOOGLE_FONTS: FontOption[] = [
  { label: 'UnifrakturCook (Blackletter)', value: "'UnifrakturCook', serif", category: 'blackletter' },
  { label: 'Old Standard TT', value: "'Old Standard TT', serif", category: 'serif' },
  { label: 'Playfair Display', value: "'Playfair Display', serif", category: 'display' },
  { label: 'Libre Baskerville', value: "'Libre Baskerville', serif", category: 'serif' },
  { label: 'Lora', value: "'Lora', serif", category: 'serif' },
  { label: 'Merriweather', value: "'Merriweather', serif", category: 'serif' },
  { label: 'EB Garamond', value: "'EB Garamond', serif", category: 'serif' },
  { label: 'Source Serif 4', value: "'Source Serif 4', serif", category: 'serif' },
  { label: 'Abril Fatface', value: "'Abril Fatface', serif", category: 'display' },
  { label: 'Oswald', value: "'Oswald', sans-serif", category: 'sans' },
];

export interface PaperDimensionSpec {
  id: Exclude<PaperSizeId, 'Custom'>;
  label: string;
  widthMm: number;
  heightMm: number;
}

export const PAPER_SIZES: PaperDimensionSpec[] = [
  { id: 'A5', label: 'A5 (148 × 210 mm)', widthMm: 148, heightMm: 210 },
  { id: 'A4', label: 'A4 (210 × 297 mm)', widthMm: 210, heightMm: 297 },
  { id: 'A3', label: 'A3 (297 × 420 mm)', widthMm: 297, heightMm: 420 },
  { id: 'Letter', label: 'Letter (8.5 × 11 in)', widthMm: 215.9, heightMm: 279.4 },
  { id: 'Legal', label: 'Legal (8.5 × 14 in)', widthMm: 215.9, heightMm: 355.6 },
  { id: 'Tabloid', label: 'Tabloid (11 × 17 in)', widthMm: 279.4, heightMm: 431.8 },
  { id: 'Broadsheet', label: 'Broadsheet (15 × 22.5 in)', widthMm: 381, heightMm: 571.5 },
];

export function formatTodayDate(): string {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export const DEFAULT_MASTHEAD: MastheadConfig = {
  title: "Let's Print Substack",
  tagline: 'read it, mark it, print it',
  volumeIssue: 'Vol. I • No. 1',
  dateLine: formatTodayDate(),
  estYear: 'Est. 2026',
};

export const BUILTIN_PRESETS: PresetDefinition[] = [
  {
    id: 'classic-broadsheet',
    name: 'Classic Broadsheet',
    description: 'Crisp off-white newsprint, black ink, 3 columns, classic serif rules.',
    settings: {
      columns: 3,
      columnGap: 6,
      columnRule: { enabled: true, style: 'solid', thickness: 0.75 },
      fonts: {
        masthead: "'Playfair Display', serif",
        headline: "'Playfair Display', serif",
        subtitleByline: "'Libre Baskerville', serif",
        body: "'Source Serif 4', serif",
      },
      typography: {
        fontSize: 9.5,
        lineHeight: 1.42,
        letterSpacing: 0,
        textAlign: 'justify',
      },
      colors: {
        paper: '#faf7f0',
        ink: '#141414',
        accent: '#7c2d12',
        paperGrain: true,
      },
      images: {
        grayscale: false,
        halftone: false,
        widthMode: 'column',
      },
      toggles: {
        dropCap: true,
        pullQuotes: true,
        hyphenation: true,
      },
    },
  },
  {
    id: 'vintage-gazette',
    name: 'Vintage Gazette',
    description: 'Sepia paper, blackletter masthead, halftone newsprint.',
    settings: {
      columns: 3,
      columnGap: 5.5,
      columnRule: { enabled: true, style: 'solid', thickness: 1 },
      fonts: {
        masthead: "'UnifrakturCook', serif",
        headline: "'Old Standard TT', serif",
        subtitleByline: "'Old Standard TT', serif",
        body: "'Old Standard TT', serif",
      },
      typography: {
        fontSize: 9.5,
        lineHeight: 1.42,
        letterSpacing: 0.005,
        textAlign: 'justify',
      },
      colors: {
        paper: '#f1e5cd',
        ink: '#261b12',
        accent: '#7a4924',
        paperGrain: true,
      },
      images: {
        grayscale: true,
        halftone: true,
        widthMode: 'column',
      },
      toggles: {
        dropCap: true,
        pullQuotes: true,
        hyphenation: true,
      },
    },
  },
  {
    id: 'modern-tabloid',
    name: 'Modern Tabloid',
    description: 'Bold condensed display type, crisp white paper, crimson rules.',
    settings: {
      columns: 4,
      columnGap: 5,
      columnRule: { enabled: true, style: 'solid', thickness: 1 },
      fonts: {
        masthead: "'Oswald', sans-serif",
        headline: "'Abril Fatface', serif",
        subtitleByline: "'Oswald', sans-serif",
        body: "'Lora', serif",
      },
      typography: {
        fontSize: 9,
        lineHeight: 1.44,
        letterSpacing: 0,
        textAlign: 'justify',
      },
      colors: {
        paper: '#ffffff',
        ink: '#0d0d0d',
        accent: '#b91c1c',
        paperGrain: false,
      },
      images: {
        grayscale: false,
        halftone: false,
        widthMode: 'full',
      },
      toggles: {
        dropCap: true,
        pullQuotes: true,
        hyphenation: true,
      },
    },
  },
  {
    id: 'minimal-editorial',
    name: 'Minimal Editorial',
    description: 'Airy two-column editorial grid with generous leading and no rules.',
    settings: {
      columns: 2,
      columnGap: 10,
      columnRule: { enabled: false, style: 'solid', thickness: 0.5 },
      fonts: {
        masthead: "'Playfair Display', serif",
        headline: "'Playfair Display', serif",
        subtitleByline: "'Source Serif 4', serif",
        body: "'Source Serif 4', serif",
      },
      typography: {
        fontSize: 10,
        lineHeight: 1.54,
        letterSpacing: 0,
        textAlign: 'left',
      },
      colors: {
        paper: '#fcfbfa',
        ink: '#1f2937',
        accent: '#475569',
        paperGrain: false,
      },
      images: {
        grayscale: false,
        halftone: false,
        widthMode: 'full',
      },
      toggles: {
        dropCap: false,
        pullQuotes: false,
        hyphenation: false,
      },
    },
  },
  {
    id: 'literary-journal',
    name: 'Literary Journal',
    description: 'Bookish cream stock, EB Garamond, classic drop caps and poise.',
    settings: {
      columns: 2,
      columnGap: 8,
      columnRule: { enabled: false, style: 'dotted', thickness: 0.75 },
      fonts: {
        masthead: "'EB Garamond', serif",
        headline: "'EB Garamond', serif",
        subtitleByline: "'EB Garamond', serif",
        body: "'EB Garamond', serif",
      },
      typography: {
        fontSize: 10.5,
        lineHeight: 1.5,
        letterSpacing: 0.005,
        textAlign: 'justify',
      },
      colors: {
        paper: '#f8f2e6',
        ink: '#1c1917',
        accent: '#6b2121',
        paperGrain: true,
      },
      images: {
        grayscale: true,
        halftone: false,
        widthMode: 'full',
      },
      toggles: {
        dropCap: true,
        pullQuotes: true,
        hyphenation: true,
      },
    },
  },
  {
    id: 'dark-mode-newspaper',
    name: 'Dark Mode Newspaper',
    description: 'Matte charcoal newsprint with warm ivory type and antique gold accents.',
    settings: {
      columns: 3,
      columnGap: 6.5,
      columnRule: { enabled: true, style: 'solid', thickness: 0.75 },
      fonts: {
        masthead: "'Playfair Display', serif",
        headline: "'Merriweather', serif",
        subtitleByline: "'Lora', serif",
        body: "'Lora', serif",
      },
      typography: {
        fontSize: 9.5,
        lineHeight: 1.46,
        letterSpacing: 0.005,
        textAlign: 'justify',
      },
      colors: {
        paper: '#161618',
        ink: '#ece8df',
        accent: '#d4a359',
        paperGrain: true,
      },
      images: {
        grayscale: false,
        halftone: false,
        widthMode: 'column',
      },
      toggles: {
        dropCap: true,
        pullQuotes: true,
        hyphenation: true,
      },
    },
  },
];

export function createDefaultSettings(): LayoutSettings {
  const first = BUILTIN_PRESETS[0];
  return {
    presetId: first.id,
    masthead: { ...DEFAULT_MASTHEAD },
    paperSize: 'A4',
    customWidth: 210,
    customHeight: 297,
    unit: 'mm',
    orientation: 'portrait',
    margins: { top: 14, bottom: 14, left: 14, right: 14 },
    toggles: {
      masthead: true,
      sourceLine: true,
      dropCap: first.settings.toggles?.dropCap ?? true,
      pullQuotes: first.settings.toggles?.pullQuotes ?? true,
      images: true,
      captions: true,
      pageNumbers: true,
      dateLine: true,
      byline: true,
      hyphenation: first.settings.toggles?.hyphenation ?? true,
    },
    columns: first.settings.columns,
    columnGap: first.settings.columnGap,
    columnRule: structuredClone(first.settings.columnRule),
    fonts: structuredClone(first.settings.fonts),
    typography: structuredClone(first.settings.typography),
    colors: structuredClone(first.settings.colors),
    images: structuredClone(first.settings.images),
  };
}

export function applyPreset(
  current: LayoutSettings,
  preset: PresetDefinition
): LayoutSettings {
  const nextStyle = structuredClone(preset.settings);
  return {
    ...current,
    presetId: preset.id,
    columns: nextStyle.columns,
    columnGap: nextStyle.columnGap,
    columnRule: nextStyle.columnRule,
    fonts: nextStyle.fonts,
    typography: nextStyle.typography,
    colors: nextStyle.colors,
    images: nextStyle.images,
    toggles: {
      ...current.toggles,
      ...(nextStyle.toggles || {}),
    },
  };
}

function extractPrimaryFamilyName(fontStack: string): string {
  const first = fontStack.split(',')[0]?.trim() || '';
  return first.replace(/^['"]|['"]$/g, '');
}

export async function ensureFontsLoaded(settings: LayoutSettings): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;

  const families = Array.from(
    new Set([
      extractPrimaryFamilyName(settings.fonts.masthead),
      extractPrimaryFamilyName(settings.fonts.headline),
      extractPrimaryFamilyName(settings.fonts.subtitleByline),
      extractPrimaryFamilyName(settings.fonts.body),
    ])
  ).filter(Boolean);

  const loadPromises: Promise<unknown>[] = [];
  for (const family of families) {
    const quoted = `"${family}"`;
    loadPromises.push(document.fonts.load(`400 12pt ${quoted}`));
    loadPromises.push(document.fonts.load(`italic 400 12pt ${quoted}`));
    loadPromises.push(document.fonts.load(`700 12pt ${quoted}`));
    loadPromises.push(document.fonts.load(`700 24pt ${quoted}`));
  }

  await Promise.race([
    Promise.allSettled(loadPromises).then(() => document.fonts.ready),
    new Promise((resolve) => setTimeout(resolve, 4000)),
  ]);
}

export function mmToUnit(mm: number, unit: MeasurementUnit): number {
  return unit === 'in' ? Number((mm / 25.4).toFixed(2)) : Number(mm.toFixed(1));
}

export function unitToMm(val: number, unit: MeasurementUnit): number {
  return unit === 'in' ? val * 25.4 : val;
}

export function getEffectivePaperSizeMm(settings: LayoutSettings): {
  widthMm: number;
  heightMm: number;
} {
  let w: number;
  let h: number;

  if (settings.paperSize === 'Custom') {
    w = unitToMm(Math.max(50, settings.customWidth || 210), settings.unit);
    h = unitToMm(Math.max(50, settings.customHeight || 297), settings.unit);
  } else {
    const spec = PAPER_SIZES.find((p) => p.id === settings.paperSize) || PAPER_SIZES[1];
    w = spec.widthMm;
    h = spec.heightMm;
  }

  if (settings.orientation === 'landscape') {
    return { widthMm: Math.max(w, h), heightMm: Math.min(w, h) };
  }
  return { widthMm: Math.min(w, h), heightMm: Math.max(w, h) };
}

const CUSTOM_PRESETS_KEY = 'letsprintsubstack.customPresets.v1';

export function loadCustomPresets(): PresetDefinition[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomPresets(presets: PresetDefinition[]): void {
  try {
    localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // ignore storage quota errors
  }
}
