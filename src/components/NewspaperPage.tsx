import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type {
  AnnotationDisplayMode,
  ArticleData,
  LayoutSettings,
  ReaderId,
  ReaderProfile,
  ReadersNote,
} from '../types/newspaper';
import {
  buildNewspaperCssVars,
  renderFragmentsToHtml,
  type PaginatedPage,
} from '../utils/paginator';

interface NewspaperPageProps {
  page: PaginatedPage;
  article: ArticleData;
  settings: LayoutSettings;
  readers: Record<ReaderId, ReaderProfile>;
  readersNote: ReadersNote;
  displayMode: AnnotationDisplayMode;
  includeAnnotations: boolean;
  onHighlightClick?: (annotationIds: string[], rect: DOMRect) => void;
}

export const NewspaperPage: React.FC<NewspaperPageProps> = ({
  page,
  article,
  settings,
  readers,
  readersNote,
  displayMode,
  includeAnnotations,
  onHighlightClick,
}) => {
  const columnsRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const [noteTops, setNoteTops] = useState<Record<string, number>>({});

  const cssVars = useMemo(() => buildNewspaperCssVars(settings), [settings]);
  const columnsHtml = useMemo(
    () => renderFragmentsToHtml(page.fragments, settings),
    [page.fragments, settings]
  );

  // Position margin note cards vertically beside their highlighted spans without overlap
  useLayoutEffect(() => {
    if (
      !includeAnnotations ||
      displayMode !== 'margin' ||
      !page.hasMarginRail ||
      !columnsRef.current ||
      !railRef.current
    ) {
      setNoteTops({});
      return;
    }

    const railEl = railRef.current;
    const colsEl = columnsRef.current;
    const railRect = railEl.getBoundingClientRect();
    const scaleY = railRect.height / (railEl.clientHeight || 1) || 1;

    const desired: Array<{ id: string; top: number; height: number }> = [];

    for (const item of page.pageNotes) {
      const id = item.annotation.id;
      const badgeEl =
        colsEl.querySelector<HTMLElement>(`[data-annotation-badge="${id}"]`) ||
        colsEl.querySelector<HTMLElement>(`[data-annotation-ids*="${id}"]`);

      const cardEl = railEl.querySelector<HTMLElement>(`[data-margin-card="${id}"]`);
      const cardHeight = cardEl ? cardEl.offsetHeight : 36;

      let rawTop = 0;
      if (badgeEl) {
        const badgeRect = badgeEl.getBoundingClientRect();
        rawTop = (badgeRect.top - railRect.top) / scaleY;
      }

      desired.push({
        id,
        top: Math.max(0, rawTop),
        height: cardHeight,
      });
    }

    desired.sort((a, b) => a.top - b.top);

    const maxBottom = railEl.clientHeight;
    const placed: Record<string, number> = {};
    let prevBottom = 0;

    for (const item of desired) {
      const clampedTop = Math.min(
        Math.max(item.top, prevBottom),
        Math.max(0, maxBottom - item.height)
      );
      placed[item.id] = Math.round(clampedTop);
      prevBottom = clampedTop + item.height + 5;
    }

    setNoteTops(placed);
  }, [page, includeAnnotations, displayMode, columnsHtml, settings]);

  const handleColumnsClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onHighlightClick) return;
    const target = e.target as HTMLElement | null;
    const mark = target?.closest('mark.np-highlight') as HTMLElement | null;
    if (!mark) return;
    const rawIds = mark.dataset.annotationIds || '';
    const ids = rawIds.split(',').filter(Boolean);
    if (ids.length > 0) {
      onHighlightClick(ids, mark.getBoundingClientRect());
    }
  };

  const pageClasses = [
    'newspaper-page',
    settings.colors.paperGrain ? 'has-grain' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const coverClasses = [
    'np-cover-figure',
    settings.images.widthMode === 'column' && settings.columns > 1 ? 'is-column-width' : '',
    settings.images.grayscale ? 'np-img-grayscale' : '',
    settings.images.halftone ? 'np-img-halftone' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const noteAuthor = readers[readersNote.authorId];

  return (
    <section
      lang="en"
      className={pageClasses}
      style={cssVars as React.CSSProperties}
      data-page-number={page.pageNumber}
    >
      {page.isFirstPage ? (
        <>
          {settings.toggles.masthead && (
            <header className="np-masthead">
              <h2 className="np-masthead-title">{settings.masthead.title}</h2>
              {settings.masthead.tagline && (
                <div className="np-masthead-tagline">{settings.masthead.tagline}</div>
              )}
              <div className="np-info-bar">
                <span>{settings.masthead.volumeIssue}</span>
                <span>{settings.toggles.dateLine ? settings.masthead.dateLine : ''}</span>
                <span>{settings.masthead.estYear}</span>
              </div>
            </header>
          )}

          {settings.toggles.sourceLine && (
            <div className="np-source-line">
              From {article.publicationName} on Substack
            </div>
          )}

          {readersNote.enabled && readersNote.text.trim() && (
            <div
              className="np-readers-note"
              style={{ borderLeftColor: noteAuthor?.color || '#2563eb' }}
            >
              <div
                className="np-readers-note-label"
                style={{ color: noteAuthor?.color || '#2563eb' }}
              >
                Reader&apos;s Note — {noteAuthor?.name || 'Reader'}
              </div>
              <div>{readersNote.text}</div>
            </div>
          )}

          <div className="np-article-header">
            <h1 className="np-headline">{article.title}</h1>
            {article.subtitle && <p className="np-deck">{article.subtitle}</p>}
            {settings.toggles.byline && article.authorName && (
              <div className="np-byline">By {article.authorName}</div>
            )}
            {settings.toggles.images && article.coverImage && (
              <figure className={coverClasses}>
                <span className="np-img-frame">
                  <img src={article.coverImage} alt="" />
                </span>
                {settings.toggles.captions && article.coverCaption && (
                  <figcaption className="np-figcaption">{article.coverCaption}</figcaption>
                )}
              </figure>
            )}
            <div style={{ clear: 'both' }} />
          </div>
        </>
      ) : (
        <div className="np-running-header">
          <span>{settings.masthead.title}</span>
          <span className="np-running-title">{article.title}</span>
          <span>Continued from p. {page.pageNumber - 1}</span>
        </div>
      )}

      <div className="np-body-row">
        <div
          ref={columnsRef}
          className={`np-columns${
            settings.typography.textAlign === 'justify' ? ' is-justified' : ''
          }${page.isLastPage ? ' is-last-page' : ''}`}
          onClick={handleColumnsClick}
          dangerouslySetInnerHTML={{ __html: columnsHtml }}
        />

        {includeAnnotations && displayMode === 'margin' && page.hasMarginRail && (
          <aside ref={railRef} className="np-margin-rail">
            {page.pageNotes.map(({ annotation, number }) => {
              const reader = readers[annotation.readerId];
              const color = reader?.color || '#2563eb';
              return (
                <div
                  key={annotation.id}
                  data-margin-card={annotation.id}
                  className="np-margin-note-card"
                  style={{
                    borderLeftColor: color,
                    top: `${noteTops[annotation.id] ?? 0}px`,
                  }}
                >
                  <div className="np-margin-note-author" style={{ color }}>
                    <span>[{number}]</span>
                    <span>{reader?.name || annotation.readerId}</span>
                  </div>
                  <div>{annotation.note}</div>
                </div>
              );
            })}
          </aside>
        )}
      </div>

      {includeAnnotations && displayMode === 'footnotes' && page.pageNotes.length > 0 && (
        <div className="np-page-footnotes">
          {page.pageNotes.map(({ annotation, number }) => {
            const reader = readers[annotation.readerId];
            const color = reader?.color || '#2563eb';
            return (
              <div key={annotation.id} className="np-page-footnote-item">
                <span style={{ color, fontWeight: 700, whiteSpace: 'nowrap' }}>
                  [{number}] {reader?.name || annotation.readerId}:
                </span>
                <span>{annotation.note}</span>
              </div>
            );
          })}
        </div>
      )}

      <footer className="np-page-footer">
        <span className="np-footer-url">
          {page.isLastPage ? article.url : article.publicationName}
        </span>
        <span>
          {settings.toggles.pageNumbers
            ? `Page ${page.pageNumber} of ${page.totalPages}`
            : ''}
        </span>
        <span className="np-footer-continued">
          {!page.isLastPage ? `Continued on page ${page.pageNumber + 1} →` : '— 30 —'}
        </span>
      </footer>
    </section>
  );
};
