import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  GitMerge,
  Link2,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AnnotationState,
  ArticleData,
  LayoutSettings,
  ShareBundle,
} from '../types/newspaper';
import {
  buildShareBundle,
  createShareLink,
  downloadShareJson,
  fetchShareByIdOrUrl,
  parseShareBundleJson,
} from '../utils/sharing';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  article: ArticleData | null;
  settings: LayoutSettings;
  annotations: AnnotationState;
  onLoadFullBundle: (bundle: ShareBundle) => void;
  onMergeBundle: (bundle: ShareBundle) => {
    addedCount: number;
    updatedCount: number;
    preservedCount: number;
  };
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  onClose,
  article,
  settings,
  annotations,
  onLoadFullBundle,
  onMergeBundle,
}) => {
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [isCreatingLink, setIsCreatingLink] = useState(false);
  const [copied, setCopied] = useState(false);
  const [linkOrIdInput, setLinkOrIdInput] = useState('');
  const [isLoadingRemote, setIsLoadingRemote] = useState(false);
  const [pendingBundle, setPendingBundle] = useState<ShareBundle | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleCreateLink = async () => {
    if (!article) return;
    setIsCreatingLink(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const bundle = buildShareBundle(article, settings, annotations);
      const { shareUrl: createdUrl } = await createShareLink(bundle);
      setShareUrl(createdUrl);
      window.history.replaceState(null, '', createdUrl);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to create share link.'
      );
    } finally {
      setIsCreatingLink(false);
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard block
    }
  };

  const handleDownloadJson = () => {
    if (!article) return;
    const bundle = buildShareBundle(article, settings, annotations);
    downloadShareJson(bundle);
    setStatusMessage('Downloaded .json share file.');
  };

  const processIncomingBundle = (incoming: ShareBundle) => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!article) {
      onLoadFullBundle(incoming);
      setStatusMessage(
        `Loaded "${incoming.article.title}" with ${incoming.annotations.length} annotation(s).`
      );
      return;
    }

    if (incoming.article.url === article.url) {
      const stats = onMergeBundle(incoming);
      setPendingBundle(null);
      setStatusMessage(
        `Merged annotations: +${stats.addedCount} new, ${stats.updatedCount} updated, ${stats.preservedCount} existing preserved.`
      );
    } else {
      setPendingBundle(incoming);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await file.text();
      const incoming = parseShareBundleJson(raw);
      processIncomingBundle(incoming);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not read share .json file.'
      );
    }
  };

  const handleFetchRemote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkOrIdInput.trim()) return;
    setIsLoadingRemote(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const incoming = await fetchShareByIdOrUrl(linkOrIdInput);
      processIncomingBundle(incoming);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not load shared link.'
      );
    } finally {
      setIsLoadingRemote(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-white border border-neutral-200 shadow-2xl overflow-hidden text-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-neutral-900">
              Share &amp; Merge Edition
            </h2>
            <p className="text-xs text-neutral-500">
              Share between Prajwal &amp; Nafisa and merge annotations without overwriting.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-neutral-100 text-neutral-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Send / Export Share */}
          {article && (
            <div className="space-y-3 pb-4 border-b border-neutral-200">
              <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Send This Newspaper ({annotations.items.length} annotation
                {annotations.items.length === 1 ? '' : 's'})
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCreateLink}
                  disabled={isCreatingLink}
                  className="h-9 px-3.5 rounded-md bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isCreatingLink ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5" />
                  )}
                  Create Share Link
                </button>

                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="h-9 px-3.5 rounded-md border border-neutral-300 bg-white text-neutral-800 text-xs font-medium hover:bg-neutral-50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .json File
                </button>
              </div>

              {shareUrl && (
                <div className="flex items-center gap-1.5 rounded-md border border-neutral-200 bg-neutral-50 p-1.5">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="flex-1 bg-transparent px-1.5 text-xs text-neutral-700 font-mono focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="h-7 px-2.5 rounded bg-neutral-900 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3 h-3" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Load / Merge Share */}
          <div className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              {article
                ? 'Open or Merge Partner’s Copy'
                : 'Open a Shared Edition'}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-9 px-3.5 rounded-md border border-neutral-300 bg-white text-neutral-800 text-xs font-medium hover:bg-neutral-50 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                {article ? 'Merge .json File' : 'Open .json File'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />

              <form onSubmit={handleFetchRemote} className="flex-1 flex gap-1.5">
                <input
                  type="text"
                  value={linkOrIdInput}
                  onChange={(e) => setLinkOrIdInput(e.target.value)}
                  placeholder="Paste share link or ID…"
                  className="flex-1 h-9 rounded-md border border-neutral-300 px-2.5 text-xs focus:border-neutral-900 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isLoadingRemote || !linkOrIdInput.trim()}
                  className="h-9 px-3 rounded-md bg-neutral-800 text-white text-xs font-medium hover:bg-neutral-900 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  {isLoadingRemote ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <GitMerge className="w-3.5 h-3.5" />
                  )}
                  {article ? 'Merge' : 'Open'}
                </button>
              </form>
            </div>

            {pendingBundle && (
              <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs space-y-2">
                <p className="text-amber-900">
                  This share file is for a different article:{' '}
                  <strong>{pendingBundle.article.title}</strong>. Load it instead of the
                  current one?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onLoadFullBundle(pendingBundle);
                      setPendingBundle(null);
                      setStatusMessage('Loaded shared edition.');
                    }}
                    className="px-3 py-1 rounded bg-neutral-900 text-white font-medium cursor-pointer"
                  >
                    Load Shared Article
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingBundle(null)}
                    className="px-3 py-1 rounded border border-neutral-300 bg-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {statusMessage && (
              <p className="text-xs text-emerald-700 font-medium bg-emerald-50 border border-emerald-200 rounded px-3 py-2">
                {statusMessage}
              </p>
            )}

            {errorMessage && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
                {errorMessage}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
