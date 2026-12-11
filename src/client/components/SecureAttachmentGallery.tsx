import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getAuthTokens } from '../api';
import type { ApplicationAttachmentRef } from '../../shared/types';

type PreviewKind = 'image' | 'pdf' | 'unsupported';

interface LoadedAttachmentState {
  status: 'loading' | 'ready' | 'error';
  blobUrl?: string;
  mimeType: string;
  kind: PreviewKind;
  errorMessage?: string;
  imageCorrupted?: boolean;
}

function classifyAttachment(att: ApplicationAttachmentRef, fetchedMime?: string): PreviewKind {
  const mime = (fetchedMime || att.mime_type || '').toLowerCase();
  const ext = att.file_name.split('.').pop()?.toLowerCase() ?? '';
  if (
    mime === 'image/jpeg' ||
    mime === 'image/jpg' ||
    mime === 'image/png' ||
    ['jpg', 'jpeg', 'png'].includes(ext)
  ) {
    return 'image';
  }
  if (mime === 'application/pdf' || ext === 'pdf') {
    return 'pdf';
  }
  return 'unsupported';
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SecureAttachmentGallery: React.FC<{
  applicationId: string;
  attachments: ApplicationAttachmentRef[];
  className?: string;
}> = ({ applicationId, attachments, className = '' }) => {
  const [loadedMap, setLoadedMap] = useState<Record<string, LoadedAttachmentState>>({});
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const createdUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    const revokeAll = () => {
      for (const u of createdUrlsRef.current) {
        URL.revokeObjectURL(u);
      }
      createdUrlsRef.current = [];
    };

    revokeAll();

    if (!attachments || attachments.length === 0) {
      setLoadedMap({});
      setActiveKey(null);
      return revokeAll;
    }

    const initial: Record<string, LoadedAttachmentState> = {};
    for (const att of attachments) {
      initial[att.storage_key] = {
        status: 'loading',
        mimeType: att.mime_type || 'application/octet-stream',
        kind: classifyAttachment(att),
      };
    }
    setLoadedMap(initial);

    const loadAll = async () => {
      const { bearerToken, testSessionToken } = getAuthTokens();
      const headers: Record<string, string> = {};
      if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;
      if (testSessionToken) headers['X-Test-Session'] = testSessionToken;

      await Promise.all(
        attachments.map(async (att) => {
          try {
            const url = `/api/applications/${encodeURIComponent(applicationId)}/attachment?storage_key=${encodeURIComponent(att.storage_key)}`;
            const resp = await fetch(url, {
              method: 'GET',
              headers,
              credentials: 'include',
            });

            if (!resp.ok) {
              const errJson = (await resp.json().catch(() => ({}))) as { message?: string };
              throw new Error(errJson.message || `Unable to load attachment (${resp.status}).`);
            }

            const rawBlob = await resp.blob();
            if (!rawBlob || rawBlob.size === 0) {
              throw new Error('Uploaded file appears to be empty or corrupted.');
            }
            const resolvedMime =
              rawBlob.type || att.mime_type || 'application/octet-stream';
            const kind = classifyAttachment(att, resolvedMime);
            const blobUrl = URL.createObjectURL(rawBlob);
            createdUrlsRef.current.push(blobUrl);

            if (cancelled) return;
            setLoadedMap((prev) => ({
              ...prev,
              [att.storage_key]: {
                status: 'ready',
                blobUrl,
                mimeType: resolvedMime,
                kind,
              },
            }));
          } catch (err) {
            if (cancelled) return;
            setLoadedMap((prev) => ({
              ...prev,
              [att.storage_key]: {
                status: 'error',
                mimeType: att.mime_type || 'application/octet-stream',
                kind: classifyAttachment(att),
                errorMessage:
                  err instanceof Error ? err.message : 'Unable to preview attachment.',
              },
            }));
          }
        })
      );
    };

    void loadAll();

    return () => {
      cancelled = true;
      revokeAll();
    };
  }, [applicationId, attachments]);

  useEffect(() => {
    if (!activeKey) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveKey(null);
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)));
      } else if (e.key === '-') {
        setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)));
      } else if (e.key === '0') {
        setZoom(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeKey]);

  if (!attachments || attachments.length === 0) return null;

  const activeAttachment = attachments.find((a) => a.storage_key === activeKey) ?? null;
  const activeState = activeAttachment ? loadedMap[activeAttachment.storage_key] : null;

  const openModal = (storageKey: string) => {
    setZoom(1);
    setActiveKey(storageKey);
  };

  return (
    <div className={`space-y-2.5 ${className}`}>
      <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
        Uploaded Attachments ({attachments.length})
      </p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {attachments.map((att) => {
          const st = loadedMap[att.storage_key];
          const kind = st?.kind ?? classifyAttachment(att);
          const isReady = st?.status === 'ready' && Boolean(st.blobUrl);
          const isImage = kind === 'image' && isReady && !st?.imageCorrupted;
          const isPdf = kind === 'pdf' && isReady;

          return (
            <div
              key={att.id || att.storage_key}
              className="flex flex-col border border-[#263D59]/65 bg-[#030914] transition-colors hover:border-[#B89A62]/65"
            >
              {/* Preview Frame */}
              {st?.status === 'loading' && (
                <div className="flex h-36 items-center justify-center bg-[#040D1B]">
                  <Loader2 className="h-5 w-5 animate-spin text-[#B89A62]" />
                </div>
              )}

              {isImage && st?.blobUrl && (
                <button
                  type="button"
                  onClick={() => openModal(att.storage_key)}
                  className="group relative h-36 w-full overflow-hidden bg-[#020710] text-left focus:outline-none"
                  aria-label={`Preview ${att.file_name}`}
                >
                  <img
                    src={st.blobUrl}
                    alt={att.file_name}
                    onError={() =>
                      setLoadedMap((prev) => ({
                        ...prev,
                        [att.storage_key]: {
                          ...prev[att.storage_key],
                          imageCorrupted: true,
                          errorMessage: 'Image file appears corrupted or unreadable.',
                        },
                      }))
                    }
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-[#02060E]/0 transition-colors group-hover:bg-[#02060E]/45">
                    <span className="inline-flex items-center gap-1.5 border border-[#D5BD8B]/70 bg-[#050E1C]/90 px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-[#F3EDE0] uppercase opacity-0 transition-opacity group-hover:opacity-100">
                      <ZoomIn className="h-3.5 w-3.5 text-[#D5BD8B]" />
                      Zoom
                    </span>
                  </div>
                </button>
              )}

              {isPdf && (
                <div className="flex h-36 flex-col items-center justify-center gap-2 bg-[#051022] px-3 text-center">
                  <FileText className="h-8 w-8 text-[#83B5ED]" />
                  <span className="font-mono text-[10px] tracking-[0.14em] text-[#83B5ED] uppercase">
                    PDF Document
                  </span>
                </div>
              )}

              {(st?.status === 'error' ||
                st?.imageCorrupted ||
                (isReady && kind === 'unsupported')) && (
                <div className="flex h-36 flex-col items-center justify-center gap-1.5 bg-[#12080D] px-3 text-center">
                  <AlertTriangle className="h-6 w-6 text-[#FCA5A5]" />
                  <p className="font-mono text-[10px] tracking-[0.12em] text-[#FCA5A5] uppercase">
                    {kind === 'unsupported'
                      ? 'Unsupported Format'
                      : 'Preview Unavailable'}
                  </p>
                  <p className="line-clamp-2 text-[11px] text-[#E8E1D2]/65">
                    {st?.errorMessage || 'Cannot render preview inline.'}
                  </p>
                </div>
              )}

              {/* Footer Metadata & Actions */}
              <div className="flex items-center justify-between gap-2 border-t border-[#263D59]/50 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-sans text-xs font-medium text-[#F3EDE0]">
                    {att.file_name}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] tabular-nums text-[#E8E1D2]/55">
                    {kind === 'image' ? (
                      <ImageIcon className="h-3 w-3 text-[#B89A62]" />
                    ) : (
                      <FileText className="h-3 w-3 text-[#83B5ED]" />
                    )}
                    <span>{formatFileSize(att.size_bytes)}</span>
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {isReady && st?.blobUrl && (isImage || isPdf) && (
                    <button
                      type="button"
                      onClick={() => openModal(att.storage_key)}
                      className="inline-flex min-h-[38px] items-center border border-[#B89A62]/45 bg-[#071426] px-3 py-1.5 font-mono text-[10px] text-[#D5BD8B] uppercase transition-colors hover:border-[#D5BD8B]"
                    >
                      {isPdf ? 'Open' : 'View'}
                    </button>
                  )}
                  {isReady && st?.blobUrl && (
                    <a
                      href={st.blobUrl}
                      download={att.file_name}
                      title={`Download ${att.file_name}`}
                      aria-label={`Download ${att.file_name}`}
                      className="inline-flex h-9 w-9 items-center justify-center border border-[#263D59] bg-[#040D1B] text-[#B9C6D8] transition-colors hover:border-[#83B5ED] hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Private Zoomable Preview Modal */}
      {activeAttachment &&
        activeState &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Attachment preview: ${activeAttachment.file_name}`}
            className="portal-app-shell fixed inset-0 z-[95] flex items-center justify-center !bg-[#02060E]/92 p-3 backdrop-blur-sm sm:p-6"
            onClick={() => setActiveKey(null)}
          >
            <div
              className="portal-modal-enter flex h-[90vh] w-full max-w-5xl flex-col border border-[#B89A62]/45 bg-[#061020] shadow-2xl shadow-black/75"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#263D59]/70 bg-[#040B18] px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                    Authorized Attachment Preview
                  </p>
                  <p className="truncate font-sans text-sm font-semibold text-[#F3EDE0]">
                    {activeAttachment.file_name}{' '}
                    <span className="ml-1.5 font-mono text-[11px] font-normal text-[#83B5ED]">
                      ({formatFileSize(activeAttachment.size_bytes)})
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {activeState.kind === 'image' && !activeState.imageCorrupted && (
                    <div className="flex items-center border border-[#263D59] bg-[#030914]">
                      <button
                        type="button"
                        onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
                        title="Zoom Out (-)"
                        aria-label="Zoom out"
                        className="inline-flex h-10 w-10 items-center justify-center text-[#E8E1D2]/80 hover:bg-[#0B1C34] hover:text-white"
                      >
                        <ZoomOut className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoom(1)}
                        title="Reset zoom (0)"
                        className="min-h-[40px] border-x border-[#263D59] px-3 py-1.5 font-mono text-[11px] tabular-nums text-[#D5BD8B] hover:bg-[#0B1C34]"
                      >
                        {Math.round(zoom * 100)}%
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)))}
                        title="Zoom In (+)"
                        aria-label="Zoom in"
                        className="inline-flex h-10 w-10 items-center justify-center text-[#E8E1D2]/80 hover:bg-[#0B1C34] hover:text-white"
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoom(1)}
                        title="Reset zoom"
                        aria-label="Reset zoom"
                        className="inline-flex h-10 w-10 items-center justify-center border-l border-[#263D59] text-[#E8E1D2]/70 hover:bg-[#0B1C34] hover:text-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {activeState.blobUrl && activeState.kind === 'pdf' && (
                    <a
                      href={activeState.blobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="portal-btn-secondary min-h-[40px] py-1.5 text-[10px]"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>Open Tab</span>
                    </a>
                  )}

                  {activeState.blobUrl && (
                    <a
                      href={activeState.blobUrl}
                      download={activeAttachment.file_name}
                      className="portal-btn-primary min-h-[40px] py-1.5 text-[10px]"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveKey(null)}
                    aria-label="Close preview"
                    className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#263D59] bg-[#040D1B] px-3 py-1.5 font-mono text-[10px] text-[#E8E1D2] uppercase transition-colors hover:border-[#D5BD8B]"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Close</span>
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="flex-1 overflow-auto bg-[#020710] p-4 touch-pan-x touch-pan-y">
                {activeState.kind === 'image' && activeState.blobUrl && !activeState.imageCorrupted ? (
                  <div className="flex min-h-full min-w-full items-center justify-center">
                    <img
                      src={activeState.blobUrl}
                      alt={activeAttachment.file_name}
                      style={{
                        width: zoom === 1 ? 'auto' : `${zoom * 100}%`,
                        maxWidth: zoom === 1 ? '100%' : 'none',
                        maxHeight: zoom === 1 ? '76vh' : 'none',
                      }}
                      className="object-contain select-none transition-[width] duration-150"
                      onError={() =>
                        setLoadedMap((prev) => ({
                          ...prev,
                          [activeAttachment.storage_key]: {
                            ...prev[activeAttachment.storage_key],
                            imageCorrupted: true,
                            errorMessage: 'Image file appears corrupted or unreadable.',
                          },
                        }))
                      }
                    />
                  </div>
                ) : activeState.kind === 'pdf' && activeState.blobUrl ? (
                  <iframe
                    title={activeAttachment.file_name}
                    src={activeState.blobUrl}
                    className="h-full min-h-[72vh] w-full border-0 bg-white"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                    <AlertTriangle className="h-10 w-10 text-[#FCA5A5]" />
                    <p className="font-display text-2xl text-[#F3EDE0]">
                      Unable to Preview Attachment
                    </p>
                    <p className="max-w-md text-xs text-[#E8E1D2]/70">
                      {activeState.errorMessage ||
                        'This file format is unsupported for inline browser preview or the file is corrupted. Use Download to inspect it locally.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
