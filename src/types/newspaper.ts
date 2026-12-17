export type PaperSizeId =
  | 'A5'
  | 'A4'
  | 'A3'
  | 'Letter'
  | 'Legal'
  | 'Tabloid'
  | 'Broadsheet'
  | 'Custom';

export type MeasurementUnit = 'mm' | 'in';
export type Orientation = 'portrait' | 'landscape';
export type ColumnRuleStyle = 'solid' | 'dashed' | 'dotted' | 'double';
export type TextAlignMode = 'justify' | 'left';
export type ImageWidthMode = 'column' | 'full';
export type AnnotationDisplayMode = 'margin' | 'footnotes';
export type ReaderId = 'prajwal' | 'nafisa';

export interface ArticleBlock {
  id: string;
  type: 'paragraph' | 'heading' | 'blockquote' | 'list' | 'figure' | 'hr' | 'footnotes';
  level?: number; // for headings (2..6)
  ordered?: boolean; // for lists
  html: string;
  text: string;
  imageSrc?: string;
  imageAlt?: string;
  caption?: string;
}

export interface ArticleData {
  url: string;
  title: string;
  subtitle: string;
  authorName: string;
  publicationName: string;
  postDate: string;
  coverImage: string | null;
  coverCaption?: string;
  blocks: ArticleBlock[];
  bodyHtml: string;
  isPaywalled: boolean;
  sourceMethod: 'api' | 'html-cheerio' | 'html-readability';
}

export interface MastheadConfig {
  title: string;
  tagline: string;
  volumeIssue: string;
  dateLine: string;
  estYear: string;
}

export interface LayoutSettings {
  presetId: string;
  masthead: MastheadConfig;
  paperSize: PaperSizeId;
  customWidth: number;
  customHeight: number;
  unit: MeasurementUnit;
  orientation: Orientation;
  margins: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
  columns: number;
  columnGap: number;
  columnRule: {
    enabled: boolean;
    style: ColumnRuleStyle;
    thickness: number;
  };
  fonts: {
    masthead: string;
    headline: string;
    subtitleByline: string;
    body: string;
  };
  typography: {
    fontSize: number; // pt
    lineHeight: number;
    letterSpacing: number; // em
    textAlign: TextAlignMode;
  };
  toggles: {
    masthead: boolean;
    sourceLine: boolean;
    dropCap: boolean;
    pullQuotes: boolean;
    images: boolean;
    captions: boolean;
    pageNumbers: boolean;
    dateLine: boolean;
    byline: boolean;
    hyphenation: boolean;
  };
  colors: {
    paper: string;
    ink: string;
    accent: string;
    paperGrain: boolean;
  };
  images: {
    grayscale: boolean;
    halftone: boolean;
    widthMode: ImageWidthMode;
  };
}

export interface PresetDefinition {
  id: string;
  name: string;
  description: string;
  isCustom?: boolean;
  settings: Omit<LayoutSettings, 'presetId' | 'masthead'> & {
    mastheadOverrides?: Partial<MastheadConfig>;
  };
}

export interface ReaderProfile {
  id: ReaderId;
  name: string;
  color: string;
}

export interface Annotation {
  id: string;
  readerId: ReaderId;
  blockId: string;
  startOffset: number;
  endOffset: number;
  quote: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReadersNote {
  enabled: boolean;
  authorId: ReaderId;
  text: string;
}

export interface AnnotationState {
  activeReaderId: ReaderId;
  displayMode: AnnotationDisplayMode;
  includeInExport: boolean;
  readers: Record<ReaderId, ReaderProfile>;
  readersNote: ReadersNote;
  items: Annotation[];
}

export interface ShareBundle {
  version: 1;
  id?: string;
  exportedAt: string;
  article: ArticleData;
  settings: LayoutSettings;
  readers: Record<ReaderId, ReaderProfile>;
  readersNote: ReadersNote;
  annotations: Annotation[];
}
