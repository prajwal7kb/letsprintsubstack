import React, { useMemo } from 'react';
import type { ArticleData, LayoutSettings } from '../types/newspaper';
import {
  buildNewspaperCssVars,
  renderFragmentsToHtml,
  type PaginatedPage,
} from '../utils/paginator';

interface NewspaperPageProps {
  page: PaginatedPage;
  article: ArticleData;
  settings: LayoutSettings;
}

export const NewspaperPage: React.FC<NewspaperPageProps> = ({
  page,
  article,
  settings,
}) => {
  const cssVars = useMemo(() => buildNewspaperCssVars(settings), [settings]);
  const columnsHtml = useMemo(
    () => renderFragmentsToHtml(page.fragments, settings),
    [page.fragments, settings]
  );

  const pageClasses = [
    'newspaper-page',
    settings.colors.paperGrain ? 'has-grain' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section
      lang="en"
      className={pageClasses}
      style={cssVars as React.CSSProperties}
      data-page-number={page.pageNumber}
      data-img-grayscale={String(settings.images.grayscale)}
      data-img-halftone={String(settings.images.halftone)}
      data-img-width={settings.images.widthMode}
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

          <div className="np-article-header">
            <h1 className="np-headline">{article.title}</h1>
            {article.subtitle && <p className="np-deck">{article.subtitle}</p>}
            {settings.toggles.byline && article.authorName && (
              <div className="np-byline">By {article.authorName}</div>
            )}
            {settings.toggles.images && article.coverImage && (
              <figure className="np-cover-figure">
                <span className="np-img-frame">
                  <img src={article.coverImage} alt="" />
                </span>
                {settings.toggles.captions && article.coverCaption && (
                  <figcaption className="np-figcaption">{article.coverCaption}</figcaption>
                )}
              </figure>
            )}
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
          className={`np-columns${
            settings.typography.textAlign === 'justify' ? ' is-justified' : ''
          }${page.balanceLastPage ? ' is-balanced' : ''}`}
          style={{
            height: settings.columns === 1 ? undefined : `${page.columnsHeightPx}px`,
            maxHeight: `${page.columnsHeightPx}px`,
          }}
          dangerouslySetInnerHTML={{ __html: columnsHtml }}
        />
      </div>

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
