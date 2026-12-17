import React, { useCallback, useEffect, useState } from 'react';
import type { ArticleData, LayoutSettings, ShareBundle } from './types/newspaper';
import { createDefaultSettings } from './data/presets';
import { fetchShareByIdOrUrl } from './utils/sharing';
import { paginateArticle, type PaginatedPage } from './utils/paginator';
import {
  buildExportHtmlDocument,
  injectDynamicPageRuleForPrint,
} from './utils/printDocument';
import { TopBar } from './components/TopBar';
import { ControlSidebar } from './components/ControlSidebar';
import { NewspaperPreview } from './components/NewspaperPreview';
import { ShareModal } from './components/ShareModal';

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [urlInput, setUrlInput] = useState('');
  const [article, setArticle] = useState<ArticleData | null>(null);
  const [settings, setSettings] = useState<LayoutSettings>(() => createDefaultSettings());

  const [pages, setPages] = useState<PaginatedPage[]>([]);
  const [isFetching, setIsFetching] = useState(false);
  const [isPaginating, setIsPaginating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [zoom, setZoom] = useState(0.75);
  const [fitMode, setFitMode] = useState(true);
  const [isExporting, setIsExporting] = useState<'pdf' | 'png' | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [resizeTick, setResizeTick] = useState(0);

  const loadShareBundle = useCallback((bundle: ShareBundle) => {
    setArticle(bundle.article);
    setUrlInput(bundle.article.url);
    setSettings(bundle.settings);
    setError(null);
  }, []);

  // Auto-load ?share={id} when opening a shared link
  useEffect(() => {
    const shareId = new URLSearchParams(window.location.search).get('share');
    if (!shareId) return;

    setIsFetching(true);
    fetchShareByIdOrUrl(shareId)
      .then((bundle) => {
        loadShareBundle(bundle);
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : 'Could not load shared newspaper link.'
        );
      })
      .finally(() => {
        setIsFetching(false);
      });
  }, [loadShareBundle]);

  // Trigger debounced repagination on window resize
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setResizeTick((t) => t + 1);
      }, 180);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (timer) clearTimeout(timer);
    };
  }, []);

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

  // Debounced live pagination on any article, layout setting, or window resize change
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
      })
        .then((nextPages) => {
          if (!cancelled) {
            setPages(nextPages);
          }
        })
        .finally(() => {
          if (!cancelled) setIsPaginating(false);
        });
    }, 100);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [article, settings, resizeTick]);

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
        />

        <NewspaperPreview
          article={article}
          pages={pages}
          isPaginating={isPaginating}
          isFetching={isFetching}
          error={error}
          settings={settings}
          zoom={zoom}
          fitMode={fitMode}
          onFitZoomComputed={handleFitZoom}
        />
      </div>

      <ShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        article={article}
        settings={settings}
        onLoadBundle={loadShareBundle}
      />
    </div>
  );
}
