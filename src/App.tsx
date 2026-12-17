import React, { useCallback, useEffect, useState } from 'react';
import type {
  Annotation,
  AnnotationState,
  ArticleData,
  LayoutSettings,
  ReaderId,
  ShareBundle,
} from './types/newspaper';
import { createDefaultSettings } from './data/presets';
import {
  createDefaultAnnotationState,
  extractSelectionAnchor,
} from './utils/annotations';
import { fetchShareByIdOrUrl, mergeShareAnnotationsIntoState } from './utils/sharing';
import { paginateArticle, type PaginatedPage } from './utils/paginator';
import {
  buildExportHtmlDocument,
  injectDynamicPageRuleForPrint,
} from './utils/printDocument';
import { TopBar } from './components/TopBar';
import { ControlSidebar } from './components/ControlSidebar';
import { NewspaperPreview } from './components/NewspaperPreview';
import { AnnotationPanel } from './components/AnnotationPanel';
import {
  AnnotationPopover,
  type PopoverDraft,
} from './components/AnnotationPopover';
import { ShareModal } from './components/ShareModal';

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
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
  const [popoverDraft, setPopoverDraft] = useState<PopoverDraft | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const loadFullShareBundle = useCallback((bundle: ShareBundle) => {
    setArticle(bundle.article);
    setUrlInput(bundle.article.url);
    setSettings(bundle.settings);
    setAnnotations((prev) => ({
      ...prev,
      readers: bundle.readers || prev.readers,
      readersNote: bundle.readersNote || prev.readersNote,
      items: Array.isArray(bundle.annotations) ? bundle.annotations : [],
    }));
    setError(null);
  }, []);

  // Auto-load ?share={id} when opening a shared link
  useEffect(() => {
    const shareId = new URLSearchParams(window.location.search).get('share');
    if (!shareId) return;

    setIsFetching(true);
    fetchShareByIdOrUrl(shareId)
      .then((bundle) => {
        loadFullShareBundle(bundle);
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : 'Could not load shared newspaper link.'
        );
      })
      .finally(() => {
        setIsFetching(false);
      });
  }, [loadFullShareBundle]);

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

  const handleTextSelected = () => {
    if (!article) return;
    const anchor = extractSelectionAnchor();
    if (!anchor) return;
    setPopoverDraft({
      mode: 'create',
      blockId: anchor.blockId,
      startOffset: anchor.startOffset,
      endOffset: anchor.endOffset,
      quote: anchor.quote,
      rect: {
        top: anchor.rect.top,
        left: anchor.rect.left,
        width: anchor.rect.width,
        bottom: anchor.rect.bottom,
      },
    });
  };

  const handleHighlightClick = (annotationIds: string[], rect: DOMRect) => {
    const matched = annotations.items.filter((a) => annotationIds.includes(a.id));
    if (matched.length === 0) return;
    setPopoverDraft({
      mode: 'edit',
      annotations: matched,
      rect: {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        bottom: rect.bottom,
      },
    });
  };

  const handleCreateAnnotation = (payload: {
    readerId: ReaderId;
    blockId: string;
    startOffset: number;
    endOffset: number;
    quote: string;
    note: string;
  }) => {
    const now = new Date().toISOString();
    const id =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `ann-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const created: Annotation = {
      id,
      readerId: payload.readerId,
      blockId: payload.blockId,
      startOffset: payload.startOffset,
      endOffset: payload.endOffset,
      quote: payload.quote,
      note: payload.note,
      createdAt: now,
      updatedAt: now,
    };

    setAnnotations((prev) => ({
      ...prev,
      includeInExport: true,
      items: [...prev.items, created],
    }));
    window.getSelection()?.removeAllRanges();
    setPopoverDraft(null);
  };

  const handleUpdateAnnotation = (id: string, note: string) => {
    const now = new Date().toISOString();
    setAnnotations((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id ? { ...item, note, updatedAt: now } : item
      ),
    }));
    setPopoverDraft((prev) =>
      prev?.mode === 'edit'
        ? {
            ...prev,
            annotations: prev.annotations.map((a) =>
              a.id === id ? { ...a, note, updatedAt: now } : a
            ),
          }
        : prev
    );
  };

  const handleDeleteAnnotation = (id: string) => {
    setAnnotations((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
    setPopoverDraft((prev) => {
      if (prev?.mode !== 'edit') return prev;
      const remaining = prev.annotations.filter((a) => a.id !== id);
      return remaining.length > 0 ? { ...prev, annotations: remaining } : null;
    });
  };

  const handlePrint = () => {
    injectDynamicPageRuleForPrint(settings);
    window.print();
  };

  const handleExport = async (kind: 'pdf' | 'png') => {
    if (!article) return;
    setIsExporting(kind);
    setError(null);
    try {
      const { html, widthMm, heightMm } = buildExportHtmlDocument(settings);
      const res = await fetch(`/api/export/${kind}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          html,
          widthMm,
          heightMm,
          filename: article.title,
        }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.error || `Failed to export ${kind.toUpperCase()}.`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug =
        article.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 60) || 'letsprintsubstack';
      a.href = url;
      a.download = `${slug}.${kind}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Export ${kind.toUpperCase()} failed.`
      );
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <div className="app-shell h-screen w-screen flex flex-col overflow-hidden bg-neutral-100">
      <TopBar
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((s) => !s)}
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
        onOpenShare={() => setShareModalOpen(true)}
        onDownloadPdf={() => handleExport('pdf')}
        onDownloadPng={() => handleExport('png')}
        onPrint={handlePrint}
        isExporting={isExporting}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <ControlSidebar
          settings={settings}
          onChange={setSettings}
          isOpen={sidebarOpen}
        >
          <AnnotationPanel
            state={annotations}
            onChange={setAnnotations}
            hasArticle={Boolean(article)}
          />
        </ControlSidebar>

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
          onTextSelected={handleTextSelected}
          onHighlightClick={handleHighlightClick}
        />
      </div>

      <AnnotationPopover
        draft={popoverDraft}
        activeReaderId={annotations.activeReaderId}
        readers={annotations.readers}
        onSwitchReader={(rid) =>
          setAnnotations((prev) => ({ ...prev, activeReaderId: rid }))
        }
        onCreate={handleCreateAnnotation}
        onUpdate={handleUpdateAnnotation}
        onDelete={handleDeleteAnnotation}
        onClose={() => setPopoverDraft(null)}
      />

      <ShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        article={article}
        settings={settings}
        annotations={annotations}
        onLoadFullBundle={loadFullShareBundle}
        onMergeBundle={(incoming) => {
          const result = mergeShareAnnotationsIntoState(annotations, incoming);
          setAnnotations(result.nextState);
          return result.stats;
        }}
      />
    </div>
  );
}
