import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FolderOpen,
  Link2,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import type {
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
  onLoadBundle: (bundle: ShareBundle) => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  onClose,
  article,
  settings,
  onLoadBundle,
}) => {
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [isCreatingLink, setIsCreatingLink] = useState(false);
  const [copied, setCopied] = useState(false);
  const [linkOrIdInput, setLinkOrIdInput] = useState('');
  const [isLoadingRemote, setIsLoadingRemote] = useState(false);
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
      const bundle = buildShareBundle(article, settings);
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
      // ignore clipboard restrictions
    }
  };

  const handleDownloadJson = () => {
    if (!article) return;
    const bundle = buildShareBundle(article, settings);
    downloadShareJson(bundle);
    setStatusMessage('Downloaded .json share file.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const raw = await file.text();
      const incoming = parseShareBundleJson(raw);
      onLoadBundle(incoming);
      setStatusMessage(`Loaded "${incoming.article.title}".`);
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
      onLoadBundle(incoming);
      setStatusMessage(`Loaded "${incoming.article.title}".`);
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
            <h2 className="font-semibold text-neutral-900">Share Newspaper</h2>
            <p className="text-xs text-neutral-500">
              Create a share link or .json file containing the article and layout settings.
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
          {article && (
            <div className="space-y-3 pb-4 border-b border-neutral-200">
              <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Export &amp; Share Current Edition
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

          <div className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Open a Shared Edition
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-9 px-3.5 rounded-md border border-neutral-300 bg-white text-neutral-800 text-xs font-medium hover:bg-neutral-50 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                Open .json File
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
                    <FolderOpen className="w-3.5 h-3.5" />
                  )}
                  Open
                </button>
              </form>
            </div>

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
