import React, { useEffect, useRef } from 'react';
import { AlertTriangle, FileText, Loader2 } from 'lucide-react';
import type {
  AnnotationDisplayMode,
  ArticleData,
  LayoutSettings,
  ReaderId,
  ReaderProfile,
  ReadersNote,
} from '../types/newspaper';
import type { PaginatedPage } from '../utils/paginator';
import { getEffectivePaperSizeMm } from '../data/presets';
import { NewspaperPage } from './NewspaperPage';

interface NewspaperPreviewProps {
  article: ArticleData | null;
  pages: PaginatedPage[];
  isPaginating: boolean;
  isFetching: boolean;
  error: string | null;
  settings: LayoutSettings;
  readers: Record<ReaderId, ReaderProfile>;
  readersNote: ReadersNote;
  displayMode: AnnotationDisplayMode;
  includeAnnotations: boolean;
  zoom: number;
  fitMode: boolean;
  onFitZoomComputed: (fitZoom: number) => void;
  onTextSelected: () => void;
  onHighlightClick: (annotationIds: string[], rect: DOMRect) => void;
}

const MM_TO_PX = 96 / 25.4;

export const NewspaperPreview: React.FC<NewspaperPreviewProps> = ({
  article,
  pages,
  isPaginating,
  isFetching,
  error,
  settings,
  readers,
  readersNote,
  displayMode,
  includeAnnotations,
  zoom,
  fitMode,
  onFitZoomComputed,
  onTextSelected,
  onHighlightClick,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const { widthMm, heightMm } = getEffectivePaperSizeMm(settings);
  const paperWidthPx = widthMm * MM_TO_PX;
  const paperHeightPx = heightMm * MM_TO_PX;

  useEffect(() => {
    if (!fitMode || !viewportRef.current) return;

    const computeFit = () => {
      if (!viewportRef.current) return;
      const availW = Math.max(240, viewportRef.current.clientWidth - 64);
      const availH = Math.max(240, viewportRef.current.clientHeight - 56);
      const scaleW = availW / paperWidthPx;
      const scaleH = availH / paperHeightPx;
      const nextZoom = Math.max(0.25, Math.min(1.6, Number(Math.min(scaleW, scaleH).toFixed(2))));
      onFitZoomComputed(nextZoom);
    };

    computeFit();
    const ro = new ResizeObserver(computeFit);
    ro.observe(viewportRef.current);
    return () => ro.disconnect();
  }, [fitMode, paperWidthPx, paperHeightPx, onFitZoomComputed]);

  return (
    <main
      ref={viewportRef}
      className="preview-viewport flex-1 h-full overflow-auto bg-neutral-300/90 relative flex flex-col items-center py-7 px-6"
      onMouseUp={onTextSelected}
    >
      {error && (
        <div className="mb-4 w-full max-w-2xl rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 shadow-sm flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
          <div>
            <p className="font-semibold">Could not load Substack post</p>
            <p className="text-red-700 mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {article?.isPaywalled && (
        <div className="mb-4 w-full max-w-2xl rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 shadow-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
          <span>
            <strong>Paywalled post:</strong> Only the free preview was publicly available for this
            article.
          </span>
        </div>
      )}

      {isFetching && (
        <div className="my-auto flex flex-col items-center gap-3 text-neutral-700">
          <Loader2 className="w-8 h-8 animate-spin text-neutral-800" />
          <div className="text-center">
            <p className="font-semibold text-sm">Fetching &amp; cleaning Substack post…</p>
            <p className="text-xs text-neutral-500 mt-1">
              Stripping subscribe boxes, widgets &amp; clutter, inlining images…
            </p>
          </div>
        </div>
      )}

      {!isFetching && !article && (
        <div className="my-auto max-w-md text-center bg-white/80 backdrop-blur border border-neutral-200 rounded-xl p-8 shadow-sm">
          <div className="mx-auto w-12 h-12 rounded-full bg-neutral-100 border border-neutral-200 flex items-center justify-center mb-4">
            <FileText className="w-6 h-6 text-neutral-700" />
          </div>
          <h2 className="text-lg font-semibold text-neutral-900 font-serif">
            Let&apos;s Print Substack
          </h2>
          <p className="text-xs uppercase tracking-widest text-neutral-500 mt-1">
            read it, mark it, print it
          </p>
          <p className="text-sm text-neutral-600 mt-4 leading-relaxed">
            Paste any Substack post URL at the top and click <strong>Generate</strong> to typeset
            only that article into a clean, print-ready broadsheet.
          </p>
        </div>
      )}

      {!isFetching && article && (
        <div className="relative flex flex-col items-center gap-6 pb-12">
          {isPaginating && (
            <div className="sticky top-2 z-20 inline-flex items-center gap-1.5 rounded-full bg-neutral-900/85 px-3 py-1 text-xs text-white shadow">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Reflowing pages…
            </div>
          )}

          <div id="newspaper-print-root" className="flex flex-col items-center gap-6">
            {pages.map((page) => (
              <div
                key={page.pageNumber}
                className="newspaper-page-scale-slot shadow-xl"
                style={{
                  width: `${paperWidthPx * zoom}px`,
                  height: `${paperHeightPx * zoom}px`,
                }}
              >
                <div
                  className="newspaper-page-scaler origin-top-left"
                  style={{
                    width: `${paperWidthPx}px`,
                    height: `${paperHeightPx}px`,
                    transform: `scale(${zoom})`,
                  }}
                >
                  <NewspaperPage
                    page={page}
                    article={article}
                    settings={settings}
                    readers={readers}
                    readersNote={readersNote}
                    displayMode={displayMode}
                    includeAnnotations={includeAnnotations}
                    onHighlightClick={onHighlightClick}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </main>
  );
};
