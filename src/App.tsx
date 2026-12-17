import React, { useCallback, useEffect, useState } from 'react';
import type { AnnotationState, ArticleData, LayoutSettings } from './types/newspaper';
import { createDefaultSettings } from './data/presets';
import { createDefaultAnnotationState } from './utils/annotations';
import { paginateArticle, type PaginatedPage } from './utils/paginator';
import { TopBar } from './components/TopBar';
import { NewspaperPreview } from './components/NewspaperPreview';

export default function App() {
  const [urlInput, setUrlInput] = useState('');
  const [article, setArticle] = useState<ArticleData | null>(null);
  const [settings, setSettings] = useState<LayoutSettings>(() => createDefaultSettings());
  const [annotations, setAnnotations] = useState<AnnotationState>(() =>
    createDefaultAnnotationState()
  );

  const [pages, setPages] = useState<PaginatedPage[]>([]);
  const [isFetching, setIsFetching] = useState(false);
  const [isPaginating, setIsPaginating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [zoom, setZoom] = useState(0.75);
  const [fitMode, setFitMode] = useState(true);
  const [isExporting, setIsExporting] = useState<'pdf' | 'png' | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;

    setIsFetching(true);
    setError(null);

    try {
      const res = await fetch('/api/fetch-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlInput.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to fetch Substack post');
      }

      const fetched: ArticleData = data.article;
      setArticle(fetched);
      setUrlInput(fetched.url);
      setAnnotations(createDefaultAnnotationState());
      setSettings((prev) => ({
        ...prev,
        masthead: {
          ...prev.masthead,
          dateLine: fetched.postDate
            ? new Date(fetched.postDate).toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })
            : prev.masthead.dateLine,
        },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error fetching post.');
    } finally {
      setIsFetching(false);
    }
  };

  // Debounced live pagination on any article, layout, or annotation change
  useEffect(() => {
    if (!article) {
      setPages([]);
      return;
    }

    let cancelled = false;
    setIsPaginating(true);

    const timer = setTimeout(() => {
      paginateArticle({
        article,
        settings,
        annotations: annotations.items,
        readers: annotations.readers,
        readersNote: annotations.readersNote,
        displayMode: annotations.displayMode,
        includeAnnotations: annotations.includeInExport,
      })
        .then((nextPages) => {
          if (!cancelled) {
            setPages(nextPages);
          }
        })
        .finally(() => {
          if (!cancelled) setIsPaginating(false);
        });
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [article, settings, annotations]);

  const handleFitZoom = useCallback((fitZoom: number) => {
    setZoom(fitZoom);
  }, []);

  const handleZoomIn = () => {
    setFitMode(false);
    setZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))));
  };

  const handleZoomOut = () => {
    setFitMode(false);
    setZoom((z) => Math.max(0.25, Number((z - 0.1).toFixed(2))));
  };

  return (
    <div className="app-shell h-screen w-screen flex flex-col overflow-hidden bg-neutral-100">
      <TopBar
        urlInput={urlInput}
        onUrlChange={setUrlInput}
        onGenerate={handleGenerate}
        isFetching={isFetching}
        hasArticle={Boolean(article)}
        pageCount={pages.length}
        zoom={zoom}
        fitMode={fitMode}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onToggleFit={() => setFitMode((f) => !f)}
        onOpenShare={() => {}}
        onDownloadPdf={() => {
          setIsExporting(null);
        }}
        onDownloadPng={() => {
          setIsExporting(null);
        }}
        onPrint={() => window.print()}
        isExporting={isExporting}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <aside className="no-print w-72 shrink-0 border-r border-neutral-200 bg-white p-4 overflow-y-auto text-sm text-neutral-600">
          <div className="text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-2">
            Broadsheet Studio
          </div>
          <p className="text-xs leading-relaxed text-neutral-500">
            Full presets, paper, column, typography, and annotation controls arrive in the next
            steps.
          </p>
          <div className="mt-4 pt-4 border-t border-neutral-200 space-y-2">
            <label className="block text-xs font-medium text-neutral-700">
              Columns ({settings.columns})
            </label>
            <input
              type="range"
              min={1}
              max={6}
              value={settings.columns}
              onChange={(e) =>
                setSettings((s) => ({ ...s, columns: Number(e.target.value) }))
              }
              className="w-full"
            />
          </div>
        </aside>

        <NewspaperPreview
          article={article}
          pages={pages}
          isPaginating={isPaginating}
          isFetching={isFetching}
          error={error}
          settings={settings}
          readers={annotations.readers}
          readersNote={annotations.readersNote}
          displayMode={annotations.displayMode}
          includeAnnotations={annotations.includeInExport}
          zoom={zoom}
          fitMode={fitMode}
          onFitZoomComputed={handleFitZoom}
          onTextSelected={() => {}}
          onHighlightClick={() => {}}
        />
      </div>
    </div>
  );
}
