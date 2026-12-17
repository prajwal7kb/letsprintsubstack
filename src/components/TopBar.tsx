import React from 'react';
import {
  Download,
  FileDown,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Newspaper,
  Printer,
  Share2,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface TopBarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  urlInput: string;
  onUrlChange: (val: string) => void;
  onGenerate: (e: React.FormEvent) => void;
  isFetching: boolean;
  hasArticle: boolean;
  pageCount: number;
  zoom: number;
  fitMode: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleFit: () => void;
  onOpenShare: () => void;
  onDownloadPdf: () => void;
  onDownloadPng: () => void;
  onPrint: () => void;
  isExporting: 'pdf' | 'png' | null;
}

export const TopBar: React.FC<TopBarProps> = ({
  sidebarOpen,
  onToggleSidebar,
  urlInput,
  onUrlChange,
  onGenerate,
  isFetching,
  hasArticle,
  pageCount,
  zoom,
  fitMode,
  onZoomIn,
  onZoomOut,
  onToggleFit,
  onOpenShare,
  onDownloadPdf,
  onDownloadPng,
  onPrint,
  isExporting,
}) => {
  return (
    <header className="no-print h-14 shrink-0 border-b border-neutral-200 bg-white px-4 flex items-center justify-between gap-3 z-30">
      {/* Brand */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Hide controls' : 'Show controls'}
          className={`w-8 h-8 rounded-md border flex items-center justify-center cursor-pointer ${
            sidebarOpen
              ? 'bg-neutral-900 border-neutral-900 text-white'
              : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-50'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
        <div className="w-8 h-8 rounded-md bg-neutral-900 text-white hidden sm:flex items-center justify-center">
          <Newspaper className="w-4 h-4" />
        </div>
        <div className="leading-tight hidden sm:block">
          <div className="text-sm font-bold tracking-tight text-neutral-900">
            Let&apos;s Print Substack
          </div>
          <div className="text-[10px] uppercase tracking-widest text-neutral-500">
            read it, mark it, print it
          </div>
        </div>
      </div>

      {/* URL Input Form */}
      <form onSubmit={onGenerate} className="flex-1 max-w-2xl flex items-center gap-2">
        <input
          type="text"
          value={urlInput}
          onChange={(e) => onUrlChange(e.target.value)}
          placeholder="Paste a Substack post URL (e.g. https://pub.substack.com/p/slug)"
          className="flex-1 h-9 rounded-md border border-neutral-300 bg-neutral-50 px-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={isFetching || !urlInput.trim()}
          className="h-9 px-4 rounded-md bg-neutral-900 text-white text-sm font-medium hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          {isFetching ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Fetching…
            </>
          ) : (
            'Generate'
          )}
        </button>
      </form>

      {/* Zoom & Actions */}
      <div className="flex items-center gap-2 shrink-0">
        {hasArticle && (
          <span className="hidden xl:inline-block text-xs text-neutral-500 mr-1">
            {pageCount} {pageCount === 1 ? 'page' : 'pages'}
          </span>
        )}

        <div className="hidden md:flex items-center rounded-md border border-neutral-200 bg-neutral-50 p-0.5">
          <button
            type="button"
            onClick={onZoomOut}
            title="Zoom out"
            className="p-1.5 rounded hover:bg-white text-neutral-700 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 text-xs font-medium tabular-nums text-neutral-700 w-12 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={onZoomIn}
            title="Zoom in"
            className="p-1.5 rounded hover:bg-white text-neutral-700 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleFit}
            title="Fit to screen"
            className={`px-2 py-1 rounded text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
              fitMode
                ? 'bg-neutral-900 text-white'
                : 'text-neutral-700 hover:bg-white'
            }`}
          >
            <Maximize2 className="w-3 h-3" />
            Fit
          </button>
        </div>

        <button
          type="button"
          disabled={!hasArticle}
          onClick={onOpenShare}
          className="h-9 px-3 rounded-md border border-neutral-300 bg-white text-neutral-800 text-xs font-medium hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Share</span>
        </button>

        <button
          type="button"
          disabled={!hasArticle || isExporting !== null}
          onClick={onDownloadPdf}
          className="h-9 px-3 rounded-md bg-amber-800 text-white text-xs font-medium hover:bg-amber-900 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer"
        >
          {isExporting === 'pdf' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <FileDown className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">Download PDF</span>
        </button>

        <button
          type="button"
          disabled={!hasArticle || isExporting !== null}
          onClick={onDownloadPng}
          title="Download PNG"
          className="h-9 px-2.5 rounded-md border border-neutral-300 bg-white text-neutral-800 text-xs font-medium hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
        >
          {isExporting === 'png' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <ImageIcon className="w-3.5 h-3.5" />
          )}
          <span className="hidden xl:inline">PNG</span>
        </button>

        <button
          type="button"
          disabled={!hasArticle}
          onClick={onPrint}
          title="Print"
          className="h-9 px-2.5 rounded-md border border-neutral-300 bg-white text-neutral-800 text-xs font-medium hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Print</span>
        </button>
      </div>
    </header>
  );
};

// Re-export Download icon check helper if needed
export { Download };
