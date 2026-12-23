"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  X,
} from "lucide-react";
import { HairlineFigure } from "@/components/ui/HairlineFigure";
import { Tabs } from "@/components/ui/Tabs";
import { formatBytes } from "@/lib/format";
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

function DocxCanvas({ downloadUrl }: { downloadUrl: string }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [rendering, setRendering] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    let active = true;
    setRendering(true);
    setErr("");

    (async () => {
      try {
        const res = await fetch(downloadUrl, { cache: "no-store" });
        if (!res.ok) throw new Error("Could not load Word file.");
        const buf = await res.arrayBuffer();
        const { renderAsync } = await import("docx-preview");
        if (!active || !hostRef.current) return;
        hostRef.current.innerHTML = "";
        await renderAsync(buf, hostRef.current, undefined, {
          className: "vss-docx",
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: false,
          breakPages: true,
          renderHeaders: true,
          renderFooters: true,
          useBase64URL: true,
        });
      } catch (e) {
        if (active) setErr(e instanceof Error ? e.message : "Could not render document.");
      } finally {
        if (active) setRendering(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [downloadUrl]);

  return (
    <div className="doc-viewer-scroll" style={{ padding: 16 }}>
      {rendering && (
        <div className="doc-viewer-center">
          <Loader2 size={20} strokeWidth={1.65} className="spin muted" />
          <span className="tabular muted text-xs">Rendering document...</span>
        </div>
      )}
      {err && !rendering && (
        <div className="doc-viewer-center">
          <HairlineFigure variant="sheets" size={68} />
          <p className="text-sm">{err}</p>
        </div>
      )}
      <div ref={hostRef} style={{ display: rendering || err ? "none" : "block" }} />
    </div>
  );
}

function ViewerBody({
  target,
  inline = false,
  onClose,
}: {
  target: DocumentViewerTarget;
  inline?: boolean;
  onClose?: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<FilePreviewPayload | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [actualSize, setActualSize] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setPreview(null);
    setSlideIdx(0);
    setSheetIdx(0);
    setActualSize(false);

    fetch(target.previewUrl, { cache: "no-store" })
      .then(async (r) => {
        const d = (await r.json()) as { preview?: FilePreviewPayload; error?: string };
        if (!active) return;
        if (!r.ok || !d.preview) {
          setError(d.error || "Could not load file preview.");
        } else {
          setPreview(d.preview);
        }
      })
      .catch(() => {
        if (active) setError("Could not load file preview.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [target.previewUrl]);

  const totalSlides = preview?.slides?.length || 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && onClose) {
        e.stopPropagation();
        onClose();
      } else if (e.key === "ArrowLeft" && totalSlides > 1) {
        setSlideIdx((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowRight" && totalSlides > 1) {
        setSlideIdx((i) => Math.min(totalSlides - 1, i + 1));
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [totalSlides, onClose]);

  const activeSlide = preview?.slides?.[slideIdx];
  const extBadge = (preview?.ext || target.filename.split(".").pop() || "FILE").toUpperCase();
  const displaySize = preview?.sizeBytes ?? target.sizeBytes;
  const inlineSrc = target.inlineUrl || `${target.downloadUrl}${target.downloadUrl.includes("?") ? "&" : "?"}inline=1`;

  const copyText = async () => {
    if (!preview?.text) return;
    try {
      await navigator.clipboard.writeText(preview.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div className={inline ? "doc-viewer-inline" : "doc-viewer-inner"}>
      <div className="doc-viewer-bar">
        <div className="row" style={{ minWidth: 0, gap: 10 }}>
          <span className="badge tabular">{extBadge}</span>
          <span className="text-sm ellipsis" data-tip={target.title} style={{ fontWeight: 500 }}>
            {target.title}
          </span>
          {typeof displaySize === "number" && (
            <span className="tabular muted text-xs">{formatBytes(displaySize)}</span>
          )}
        </div>

        <div className="row" style={{ gap: 6, flexShrink: 0 }}>
          {preview?.kind === "slides" && totalSlides > 1 && (
            <div className="row" style={{ gap: 4, marginRight: 6 }}>
              <button
                type="button"
                className="btn btn-hairline btn-icon"
                disabled={slideIdx === 0}
                onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                aria-label="Previous slide"
                data-tip="Previous (←)"
              >
                <ChevronLeft size={14} strokeWidth={1.65} />
              </button>
              <span className="tabular text-xs" style={{ minWidth: 52, textAlign: "center" }}>
                {String(slideIdx + 1).padStart(2, "0")} / {String(totalSlides).padStart(2, "0")}
              </span>
              <button
                type="button"
                className="btn btn-hairline btn-icon"
                disabled={slideIdx === totalSlides - 1}
                onClick={() => setSlideIdx((i) => Math.min(totalSlides - 1, i + 1))}
                aria-label="Next slide"
                data-tip="Next (→)"
              >
                <ChevronRight size={14} strokeWidth={1.65} />
              </button>
            </div>
          )}

          {(preview?.kind === "image" || (preview?.kind === "slides" && activeSlide?.imageDataUrl)) && (
            <button
              type="button"
              className="btn btn-hairline btn-sm"
              onClick={() => setActualSize((v) => !v)}
              data-tip={actualSize ? "Fit to frame" : "Actual size (100%)"}
            >
              {actualSize ? <Minimize2 size={13} strokeWidth={1.65} /> : <Maximize2 size={13} strokeWidth={1.65} />}
              <span>{actualSize ? "Fit" : "100%"}</span>
            </button>
          )}

          {preview?.kind === "text" && (
            <button type="button" className="btn btn-hairline btn-sm" onClick={() => void copyText()}>
              {copied ? <Check size={13} strokeWidth={1.65} /> : <Copy size={13} strokeWidth={1.65} />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          )}

          {preview?.kind === "pdf" && (
            <a
              href={inlineSrc}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-hairline btn-sm"
              data-tip="Open in browser tab"
            >
              <ExternalLink size={13} strokeWidth={1.65} />
              <span>New Tab</span>
            </a>
          )}

          <a
            href={target.downloadUrl}
            download={target.filename}
            className="btn btn-hairline btn-sm"
            data-tip="Download original file"
          >
            <Download size={13} strokeWidth={1.65} />
            <span>Download</span>
          </a>

          {onClose && (
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={onClose}
              aria-label="Close viewer"
              data-tip="Close (Esc)"
            >
              <X size={16} strokeWidth={1.65} />
            </button>
          )}
        </div>
      </div>

      <div className="doc-viewer-stage">
        {loading && (
          <div className="doc-viewer-center">
            <Loader2 size={20} strokeWidth={1.65} className="spin muted" />
            <span className="tabular muted text-xs">Loading file...</span>
          </div>
        )}

        {!loading && error && (
          <div className="doc-viewer-center">
            <HairlineFigure variant="sheets" size={68} />
            <p className="text-sm" style={{ fontWeight: 500 }}>{error}</p>
            <a href={target.downloadUrl} download={target.filename} className="btn btn-hairline btn-sm">
              <Download size={14} strokeWidth={1.65} /> Download Original
            </a>
          </div>
        )}

        {!loading && !error && preview?.kind === "pdf" && (
          <iframe
            src={`${inlineSrc}#toolbar=1&view=FitH`}
            title={target.title}
            className="doc-viewer-pdf"
          />
        )}

        {!loading && !error && preview?.kind === "image" && (
          <div className={`doc-viewer-media ${actualSize ? "actual" : ""}`}>
            <img src={inlineSrc} alt={target.title} />
          </div>
        )}

        {!loading && !error && preview?.kind === "docx" && (
          <DocxCanvas downloadUrl={target.downloadUrl} />
        )}

        {!loading && !error && preview?.kind === "slides" && activeSlide && (
          <div className="doc-viewer-slides-wrap">
            <div className="doc-viewer-slide-canvas">
              <div className="doc-viewer-slide-card">
                <div className="row-between" style={{ marginBottom: 12 }}>
                  <span className="tabular muted text-xs">{activeSlide.label}</span>
                  {preview.note && <span className="muted text-xs">{preview.note}</span>}
                </div>
                {activeSlide.imageDataUrl && (
                  <div className={`doc-viewer-slide-img ${actualSize ? "actual" : ""}`}>
                    <img src={activeSlide.imageDataUrl} alt={activeSlide.label} />
                  </div>
                )}
                {activeSlide.texts && activeSlide.texts.length > 0 && (
                  <div className="doc-viewer-slide-text stack-xs">
                    {activeSlide.texts.map((line, i) => (
                      <p key={i} className={i === 0 ? "doc-viewer-slide-heading" : "text-sm"}>
                        {line}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {totalSlides > 1 && (
              <div className="doc-viewer-filmstrip" role="tablist" aria-label="Slides">
                {preview.slides!.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={idx === slideIdx}
                    className={`doc-viewer-thumb ${idx === slideIdx ? "active" : ""}`}
                    onClick={() => setSlideIdx(idx)}
                  >
                    {s.imageDataUrl ? (
                      <img src={s.imageDataUrl} alt={s.label} />
                    ) : (
                      <span className="tabular text-xs">{String(idx + 1).padStart(2, "0")}</span>
                    )}
                    <span className="doc-viewer-thumb-num tabular">{String(idx + 1).padStart(2, "0")}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {!loading && !error && preview?.kind === "workbook" && preview.sheets && preview.sheets.length > 0 && (() => {
          const activeSheet = preview.sheets[sheetIdx] || preview.sheets[0];
          return (
            <div className="doc-viewer-slides-wrap">
              {preview.sheets.length > 1 && (
                <div style={{ padding: "8px 16px", borderBottom: "1px solid var(--hairline)", background: "var(--bg)" }}>
                  <Tabs
                    items={preview.sheets.map((s, idx) => ({
                      id: String(idx),
                      label: s.name,
                    }))}
                    activeId={String(sheetIdx)}
                    onChange={(id) => setSheetIdx(Number(id))}
                  />
                </div>
              )}
              <div className="doc-viewer-scroll" style={{ padding: 16 }}>
                <div className="table-wrap" style={{ background: "var(--bg)" }}>
                  <table className="data-table">
                    {activeSheet.headers.length > 0 && (
                      <thead>
                        <tr>
                          {activeSheet.headers.map((h, i) => (
                            <th key={i}>{h || `Col ${i + 1}`}</th>
                          ))}
                        </tr>
                      </thead>
                    )}
                    <tbody>
                      {activeSheet.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="cell-sans">{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {activeSheet.truncated && (
                  <p className="tabular muted text-xs" style={{ marginTop: 10 }}>
                    Showing first 250 rows. Download the workbook to view all rows.
                  </p>
                )}
              </div>
            </div>
          );
        })()}

        {!loading && !error && preview?.kind === "archive" && (
          <div className="doc-viewer-scroll">
            <div className="stack-sm" style={{ maxWidth: 920, margin: "0 auto" }}>
              <div className="row-between">
                <span className="section-label">Archive Contents</span>
                <span className="tabular muted text-xs">{preview.totalFiles || 0} files</span>
              </div>
              <div className="table-wrap" style={{ background: "var(--bg)" }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>File Path</th>
                      <th className="num">Size</th>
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

        {!loading && !error && preview?.kind === "bim" && preview.bim && (
          <div className="doc-viewer-scroll">
            <div className="stack-md" style={{ maxWidth: 780, margin: "0 auto" }}>
              <div className="card stack-md" style={{ padding: 24, background: "var(--bg)" }}>
                <div className="section-label">IFC BIM Model Summary</div>
                <div className="grid-3">
                  <div>
                    <div className="tabular muted text-xs">Project</div>
                    <div className="text-sm" style={{ fontWeight: 500 }}>{preview.bim.projectName}</div>
                  </div>
                  <div>
                    <div className="tabular muted text-xs">IFC Schema</div>
                    <div className="tabular text-sm" style={{ fontWeight: 500 }}>{preview.bim.schema}</div>
                  </div>
                  <div>
                    <div className="tabular muted text-xs">Authoring App</div>
                    <div className="text-sm" style={{ fontWeight: 500 }}>{preview.bim.authoringApp}</div>
                  </div>
                </div>
                {preview.bim.storeys.length > 0 && (
                  <div className="stack-xs">
                    <div className="section-label">Building Storeys ({preview.bim.storeys.length})</div>
                    <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                      {preview.bim.storeys.map((st) => (
                        <span key={st} className="badge">{st}</span>
                      ))}
                    </div>
                  </div>
                )}
                {preview.bim.entities.length > 0 && (() => {
                  const maxCount = Math.max(1, ...preview.bim!.entities.map((e) => e.count));
                  return (
                    <div className="stack-xs">
                      <div className="section-label">Element Breakdown</div>
                      <div className="stack-xs">
                        {preview.bim!.entities.map((ent, idx) => (
                          <div key={ent.type} className="stack-xs" style={{ gap: 4 }}>
                            <div className="row-between">
                              <span className="tabular text-xs" style={{ color: idx === 0 ? "var(--ink)" : "var(--ink-secondary)" }}>
                                {ent.type}
                              </span>
                              <span className="tabular text-xs muted">{ent.count}</span>
                            </div>
                            <div style={{ height: 2, background: "var(--hairline)", width: "100%" }}>
                              <div
                                style={{
                                  height: 2,
                                  width: `${Math.max(4, Math.round((ent.count / maxCount) * 100))}%`,
                                  background: idx === 0 ? "var(--accent)" : "var(--ink)",
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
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
