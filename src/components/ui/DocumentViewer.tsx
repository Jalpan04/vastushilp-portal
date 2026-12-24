"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Download, ExternalLink, Loader2, X } from "lucide-react";
import { HairlineFigure } from "@/components/ui/HairlineFigure";
import { PdfCanvasViewer } from "@/components/ui/PdfCanvasViewer";
import { copyTextToClipboard, formatBytes } from "@/lib/format";
import { usePresence } from "@/lib/usePresence";
import type { FilePreviewPayload } from "@/lib/file-preview";

export interface DocumentViewerTarget {
  title: string;
  filename: string;
  previewUrl: string;
  downloadUrl: string;
  inlineUrl?: string;
  sizeBytes?: number;
}

function ViewerBody({
  target,
  onClose,
  inline = false,
}: {
  target: DocumentViewerTarget;
  onClose?: () => void;
  inline?: boolean;
}) {
  const [preview, setPreview] = useState<FilePreviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setPreview(null);

    fetch(target.previewUrl, { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as { preview?: FilePreviewPayload; error?: string };
        if (!res.ok || !data.preview) {
          throw new Error(data.error || "Could not load file preview.");
        }
        if (active) setPreview(data.preview);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load preview.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [target.previewUrl]);

  useEffect(() => {
    if (inline) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && onClose) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inline, onClose]);

  const ext = (preview?.ext || target.filename.split(".").pop() || "file").toUpperCase();
  const inlineSrc = target.inlineUrl || `${target.downloadUrl}?inline=1`;

  const handleCopyText = async () => {
    if (!preview?.text) return;
    const ok = await copyTextToClipboard(preview.text);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className={inline ? "doc-viewer-inline" : "doc-viewer-inner"}>
      <div className="doc-viewer-bar">
        <div className="row" style={{ gap: 10, minWidth: 0, flex: 1 }}>
          <span className="badge tabular" style={{ flexShrink: 0 }}>{ext}</span>
          <span className="ellipsis" style={{ fontWeight: 500, fontSize: "0.9375rem" }} data-tip={target.title}>
            {target.title}
          </span>
          {(preview?.sizeBytes || target.sizeBytes) ? (
            <span className="tabular muted text-xs" style={{ flexShrink: 0 }}>
              {formatBytes(preview?.sizeBytes || target.sizeBytes || 0)}
            </span>
          ) : null}
        </div>

        <div className="row" style={{ gap: 6, flexShrink: 0 }}>
          {preview?.kind === "text" && (
            <button type="button" className="btn btn-hairline btn-sm" onClick={() => void handleCopyText()}>
              {copied ? <Check size={14} strokeWidth={1.65} /> : <Copy size={14} strokeWidth={1.65} />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          )}
          {preview?.kind === "pdf" && (
            <a href={inlineSrc} target="_blank" rel="noreferrer" className="btn btn-hairline btn-sm">
              <ExternalLink size={14} strokeWidth={1.65} />
              <span>New Tab</span>
            </a>
          )}
          <a href={target.downloadUrl} download={target.filename} className="btn btn-hairline btn-sm">
            <Download size={14} strokeWidth={1.65} />
            <span>Download</span>
          </a>
          {!inline && onClose && (
            <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close viewer">
              <X size={16} strokeWidth={1.65} />
            </button>
          )}
        </div>
      </div>

      <div className="doc-viewer-stage">
        {loading && (
          <div className="doc-viewer-center">
            <Loader2 size={20} strokeWidth={1.65} className="spin muted" />
            <span className="tabular muted text-xs">Loading preview...</span>
          </div>
        )}

        {!loading && error && (
          <div className="doc-viewer-center">
            <HairlineFigure variant="sheets" size={76} />
            <p className="text-sm">{error}</p>
            <a href={target.downloadUrl} download={target.filename} className="btn btn-hairline btn-sm">
              <Download size={14} strokeWidth={1.65} /> Download Original
            </a>
          </div>
        )}

        {!loading && !error && preview?.kind === "pdf" && (
          <PdfCanvasViewer
            url={inlineSrc}
            downloadUrl={target.downloadUrl}
            filename={target.filename}
            title={target.title}
          />
        )}

        {!loading && !error && preview?.kind === "image" && (
          <div className="doc-viewer-center" style={{ padding: 24 }}>
            <img src={inlineSrc} alt={target.title} className="doc-viewer-image" />
          </div>
        )}

        {!loading && !error && preview?.kind === "archive" && (
          <div className="doc-viewer-scroll">
            <div className="stack-sm">
              <div className="row-between">
                <span className="section-label">Archive Contents</span>
                <span className="tabular muted text-xs">
                  {preview.totalFiles ?? (preview.entries?.length || 0)} files
                  {(preview.totalFiles ?? 0) > (preview.entries?.length || 0)
                    ? ` (showing first ${preview.entries?.length})`
                    : ""}
                </span>
              </div>
              <div className="table-wrap" style={{ background: "var(--bg)" }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>File Path</th>
                      <th className="num" style={{ width: 110 }}>Size</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(preview.entries || []).map((entry) => (
                      <tr key={entry.path}>
                        <td className="cell-sans">{entry.path}</td>
                        <td className="num muted">{formatBytes(entry.sizeBytes)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {!loading && !error && preview?.kind === "table" && (
          <div className="doc-viewer-scroll">
            <div className="table-wrap" style={{ background: "var(--bg)" }}>
              <table className="data-table">
                {preview.headers && preview.headers.length > 0 && (
                  <thead>
                    <tr>
                      {preview.headers.map((h, i) => (
                        <th key={i}>{h || `Col ${i + 1}`}</th>
                      ))}
                    </tr>
                  </thead>
                )}
                <tbody>
                  {(preview.rows || []).map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="cell-sans">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!loading && !error && preview?.kind === "text" && (
          <div className="doc-viewer-scroll">
            <pre className="doc-viewer-pre">{preview.text}</pre>
          </div>
        )}

        {!loading && !error && preview?.kind === "unsupported" && (
          <div className="doc-viewer-center">
            <HairlineFigure variant="sheets" size={76} />
            <div style={{ textAlign: "center", maxWidth: 420 }} className="stack-xs">
              <p className="text-sm" style={{ fontWeight: 500 }}>{target.filename}</p>
              <p className="muted text-xs">{preview.note}</p>
            </div>
            <a href={target.downloadUrl} download={target.filename} className="btn btn-ink btn-sm">
              <Download size={14} strokeWidth={1.65} /> Download File
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

export function InlineFormatViewer({ target }: { target: DocumentViewerTarget }) {
  return <ViewerBody target={target} inline />;
}

export function DocumentViewer({
  target,
  onClose,
}: {
  target: DocumentViewerTarget | null;
  onClose: () => void;
}) {
  const open = Boolean(target);
  const { mounted, closing } = usePresence(open, 180);
  const [cachedTarget, setCachedTarget] = useState<DocumentViewerTarget | null>(target);

  useEffect(() => {
    if (target) setCachedTarget(target);
  }, [target]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!mounted || !cachedTarget) return null;

  return createPortal(
    <div
      className={`doc-viewer-backdrop no-print ${closing ? "closing" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={cachedTarget.title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`doc-viewer-frame ${closing ? "closing" : ""}`}>
        <ViewerBody target={cachedTarget} onClose={onClose} />
      </div>
    </div>,
    document.body
  );
}
