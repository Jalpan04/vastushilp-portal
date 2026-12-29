"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  Maximize2,
  Minus,
  Plus,
  RotateCw,
  Scan,
} from "lucide-react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";

interface PdfCanvasViewerProps {
  url: string;
  downloadUrl: string;
  filename: string;
  title: string;
  height?: string;
}

type FitMode = "width" | "page" | "custom";

function computePageBox(
  baseW: number,
  baseH: number,
  fitMode: FitMode,
  scale: number,
  stageW: number,
  stageH: number,
): { w: number; h: number; effectiveScale: number } {
  let effectiveScale = scale;
  if (fitMode === "width" && stageW > 64) {
    effectiveScale = (stageW - 48) / baseW;
  } else if (fitMode === "page" && stageW > 64 && stageH > 64) {
    const sw = (stageW - 48) / baseW;
    const sh = (stageH - 48) / baseH;
    effectiveScale = Math.min(sw, sh);
  }
  effectiveScale = Math.max(0.25, Math.min(3.5, effectiveScale));
  return {
    w: Math.max(120, Math.floor(baseW * effectiveScale)),
    h: Math.max(120, Math.floor(baseH * effectiveScale)),
    effectiveScale,
  };
}

function ContinuousVirtualPage({
  pdf,
  pageNumber,
  scale,
  rotation,
  fitMode,
  stageW,
  stageH,
  expectedBase,
  onBaseSize,
  scrollRoot,
}: {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  rotation: number;
  fitMode: FitMode;
  stageW: number;
  stageH: number;
  expectedBase: { w: number; h: number };
  onBaseSize: (page: number, w: number, h: number) => void;
  scrollRoot: HTMLElement | null;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [inRange, setInRange] = useState(pageNumber <= 3);
  const [rendering, setRendering] = useState(false);

  const rotatedBaseW = rotation % 180 === 0 ? expectedBase.w : expectedBase.h;
  const rotatedBaseH = rotation % 180 === 0 ? expectedBase.h : expectedBase.w;
  const box = computePageBox(rotatedBaseW, rotatedBaseH, fitMode, scale, stageW, stageH);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInRange(entry.isIntersecting);
      },
      { root: scrollRoot, rootMargin: "700px 0px", threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [scrollRoot]);

  useEffect(() => {
    if (!inRange) return;
    let cancelled = false;
    let renderTask: RenderTask | null = null;

    async function render() {
      setRendering(true);
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;

        const raw = page.getViewport({ scale: 1, rotation: 0 });
        if (Math.abs(raw.width - expectedBase.w) > 1 || Math.abs(raw.height - expectedBase.h) > 1) {
          onBaseSize(pageNumber, raw.width, raw.height);
        }

        const base = page.getViewport({ scale: 1, rotation });
        const { w, h, effectiveScale } = computePageBox(base.width, base.height, fitMode, scale, stageW, stageH);
        const viewport = page.getViewport({ scale: effectiveScale, rotation });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;

        renderTask = page.render({
          canvas,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });
        await renderTask.promise;
        if (!cancelled) setRendering(false);
        page.cleanup();
      } catch (err) {
        if (!cancelled && (err as { name?: string })?.name !== "RenderingCancelledException") {
          setRendering(false);
        }
      }
    }

    void render();
    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [inRange, pdf, pageNumber, scale, rotation, fitMode, stageW, stageH, expectedBase.w, expectedBase.h, onBaseSize]);

  return (
    <div
      ref={wrapRef}
      data-page={pageNumber}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 6,
        flexShrink: 0,
      }}
    >
      {/* Fixed box dimensions locked to exact aspect ratio prevent any scroll-height jitter */}
      <div
        style={{
          position: "relative",
          width: box.w,
          height: box.h,
          background: "#FFFFFF",
          border: "1px solid #E5E5E5",
          overflow: "hidden",
          flexShrink: 0,
        }}
      >
        {inRange ? (
          <>
            <canvas ref={canvasRef} style={{ display: "block", width: "100%", height: "100%" }} />
            {rendering && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "rgba(255,255,255,0.65)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Loader2 size={18} strokeWidth={1.65} className="spin muted" />
              </div>
            )}
          </>
        ) : (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span className="tabular muted text-xs">Page {pageNumber}</span>
          </div>
        )}
      </div>
      <span className="tabular muted" style={{ fontSize: "0.7rem", height: 16, lineHeight: "16px" }}>
        Page {pageNumber}
      </span>
    </div>
  );
}

export function PdfCanvasViewer({
  url,
  downloadUrl,
  filename,
  title,
  height = "100%",
}: PdfCanvasViewerProps) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [fitMode, setFitMode] = useState<FitMode>("width");
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [defaultBase, setDefaultBase] = useState<{ w: number; h: number }>({ w: 595, h: 842 });
  const [pageBases, setPageBases] = useState<Record<number, { w: number; h: number }>>({});

  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageEl, setStageEl] = useState<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState({ w: 900, h: 640 });

  const setStageNode = useCallback((node: HTMLDivElement | null) => {
    stageRef.current = node;
    setStageEl(node);
  }, []);

  // Ignore tiny (< 6px) width fluctuations caused by scrollbar toggles
  useEffect(() => {
    const el = stageEl;
    if (!el) return;
    const measure = (w: number, h: number) => {
      const nw = Math.floor(w);
      const nh = Math.floor(h);
      setStageSize((prev) =>
        Math.abs(prev.w - nw) < 6 && Math.abs(prev.h - nh) < 6 ? prev : { w: nw, h: nh },
      );
    };
    const r = el.getBoundingClientRect();
    measure(r.width, r.height);
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) measure(rect.width, rect.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [stageEl]);

  useEffect(() => {
    let active = true;
    let loadingTaskRef: { destroy: () => Promise<void> } | null = null;
    setLoading(true);
    setError(null);
    setPdf(null);
    setPage(1);
    setPageInput("1");
    setRotation(0);
    setFitMode("width");
    setScale(1);
    setPageBases({});

    async function load() {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const loadingTask = pdfjs.getDocument({
          url,
          rangeChunkSize: 65536,
          disableAutoFetch: true,
          disableStream: false,
        });
        loadingTaskRef = loadingTask;
        const doc = await loadingTask.promise;
        if (!active) {
          void loadingTask.destroy();
          return;
        }

        // Seed exact aspect ratio from Page 1 so every unrendered slot matches its real height
        try {
          const p1 = await doc.getPage(1);
          if (!active) {
            void loadingTask.destroy();
            return;
          }
          const vp = p1.getViewport({ scale: 1 });
          setDefaultBase({ w: vp.width, h: vp.height });
          setPageBases({ 1: { w: vp.width, h: vp.height } });
        } catch {
          // fallback to A4
        }

        setPdf(doc);
        setNumPages(doc.numPages);
        setLoading(false);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load PDF.");
        setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
      if (loadingTaskRef) {
        void loadingTaskRef.destroy();
      }
    };
  }, [url]);

  const recordBaseSize = useCallback((pageNum: number, w: number, h: number) => {
    setPageBases((prev) => {
      const existing = prev[pageNum];
      if (existing && Math.abs(existing.w - w) <= 1 && Math.abs(existing.h - h) <= 1) {
        return prev;
      }
      return { ...prev, [pageNum]: { w, h } };
    });
  }, []);

  // Track active page smoothly via rAF on scroll (no IntersectionObserver thrashing)
  useEffect(() => {
    const el = stageEl;
    if (!el || !numPages) return;
    let raf = 0;
    const syncActivePage = () => {
      raf = 0;
      const rootRect = el.getBoundingClientRect();
      const targetY = rootRect.top + rootRect.height * 0.4;
      const nodes = el.querySelectorAll<HTMLElement>("[data-page]");
      let bestPage = 1;
      let bestDist = Infinity;
      nodes.forEach((node) => {
        const r = node.getBoundingClientRect();
        const center = (r.top + r.bottom) * 0.5;
        const d = Math.abs(center - targetY);
        if (d < bestDist) {
          bestDist = d;
          bestPage = Number(node.dataset.page || 1);
        }
      });
      setPage(bestPage);
      setPageInput(String(bestPage));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(syncActivePage);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      el.removeEventListener("scroll", onScroll);
    };
  }, [stageEl, numPages]);

  const goToPage = useCallback(
    (next: number) => {
      if (!numPages) return;
      const clamped = Math.max(1, Math.min(numPages, next));
      setPage(clamped);
      setPageInput(String(clamped));
      const stage = stageRef.current;
      const el = stage?.querySelector(`[data-page="${clamped}"]`) as HTMLElement | null;
      if (stage && el) {
        const stageRect = stage.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        stage.scrollTo({
          top: stage.scrollTop + (elRect.top - stageRect.top) - 8,
          behavior: "smooth",
        });
      }
    },
    [numPages],
  );

  const zoomBy = useCallback(
    (delta: number) => {
      setFitMode("custom");
      setScale((prev) => {
        const base = fitMode === "custom" ? prev : 1;
        return Math.max(0.4, Math.min(3.0, Number((base + delta).toFixed(2))));
      });
    },
    [fitMode],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        goToPage(page + 1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        goToPage(page - 1);
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        zoomBy(0.2);
      } else if (e.key === "-") {
        e.preventDefault();
        zoomBy(-0.2);
      } else if (e.key === "0") {
        e.preventDefault();
        setFitMode("width");
        setScale(1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page, goToPage, zoomBy]);

  const commitPageInput = () => {
    const n = parseInt(pageInput, 10);
    if (!Number.isNaN(n)) goToPage(n);
    else setPageInput(String(page));
  };

  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        height,
        minHeight: 0,
        flex: 1,
        background: "#FAFAFA",
        overflow: "hidden",
      }}
      aria-label={title}
    >
      <div
        ref={setStageNode}
        className="pdf-scroll-stage"
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          overflowX: "auto",
          scrollbarGutter: "stable",
          overscrollBehavior: "contain",
          padding: "24px 24px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 20,
        }}
      >
        {loading && (
          <div style={{ margin: "auto", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
            <Loader2 size={20} strokeWidth={1.65} className="spin muted" />
            <span className="tabular muted text-xs">Streaming PDF...</span>
          </div>
        )}

        {!loading && error && (
          <div style={{ margin: "auto", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <p className="text-sm">{error}</p>
            <a href={downloadUrl} download={filename} className="btn btn-hairline btn-sm">
              <Download size={14} strokeWidth={1.65} /> Download PDF
            </a>
          </div>
        )}

        {!loading && !error && pdf &&
          Array.from({ length: numPages }, (_, idx) => {
            const pNum = idx + 1;
            return (
              <ContinuousVirtualPage
                key={pNum}
                pdf={pdf}
                pageNumber={pNum}
                scale={scale}
                rotation={rotation}
                fitMode={fitMode}
                stageW={stageSize.w}
                stageH={stageSize.h}
                expectedBase={pageBases[pNum] || defaultBase}
                onBaseSize={recordBaseSize}
                scrollRoot={stageEl}
              />
            );
          })}
      </div>

      {/* Floating Bottom Hairline Control Bar (Option B — Continuous Scroll) */}
      {!loading && !error && pdf && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: 14,
            transform: "translateX(-50%)",
            display: "flex",
            alignItems: "center",
            gap: 4,
            padding: "4px 6px",
            background: "#FFFFFF",
            border: "1px solid #000000",
            zIndex: 10,
            whiteSpace: "nowrap",
          }}
        >
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            style={{ width: 28, height: 28 }}
            disabled={page <= 1}
            onClick={() => goToPage(page - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft size={14} strokeWidth={1.65} />
          </button>
          <input
            type="text"
            inputMode="numeric"
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            onBlur={commitPageInput}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitPageInput();
            }}
            aria-label="Current page"
            className="tabular"
            style={{
              width: 34,
              height: 24,
              border: "1px solid #E5E5E5",
              textAlign: "center",
              fontSize: "0.75rem",
              background: "#FFFFFF",
              color: "#000000",
            }}
          />
          <span className="tabular muted text-xs" style={{ padding: "0 4px" }}>
            / {numPages}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            style={{ width: 28, height: 28 }}
            disabled={page >= numPages}
            onClick={() => goToPage(page + 1)}
            aria-label="Next page"
          >
            <ChevronRight size={14} strokeWidth={1.65} />
          </button>

          <span style={{ width: 1, height: 18, background: "#E5E5E5", margin: "0 4px" }} />

          <button
            type="button"
            className="btn btn-ghost btn-icon"
            style={{ width: 28, height: 28 }}
            onClick={() => zoomBy(-0.2)}
            aria-label="Zoom out"
          >
            <Minus size={14} strokeWidth={1.65} />
          </button>
          <span className="tabular text-xs" style={{ minWidth: 42, textAlign: "center" }}>
            {fitMode === "width" ? "Fit W" : fitMode === "page" ? "Fit P" : `${Math.round(scale * 100)}%`}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            style={{ width: 28, height: 28 }}
            onClick={() => zoomBy(0.2)}
            aria-label="Zoom in"
          >
            <Plus size={14} strokeWidth={1.65} />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            style={{ width: 28, height: 28 }}
            onClick={() => setFitMode("width")}
            aria-label="Fit width"
            title="Fit width"
          >
            <Scan size={14} strokeWidth={1.65} />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            style={{ width: 28, height: 28 }}
            onClick={() => setFitMode("page")}
            aria-label="Fit page"
            title="Fit page"
          >
            <Maximize2 size={14} strokeWidth={1.65} />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            style={{ width: 28, height: 28 }}
            onClick={() => setRotation((r) => (r + 90) % 360)}
            aria-label="Rotate clockwise"
            title="Rotate"
          >
            <RotateCw size={14} strokeWidth={1.65} />
          </button>

          <span style={{ width: 1, height: 18, background: "#E5E5E5", margin: "0 4px" }} />

          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost btn-icon"
            style={{ width: 28, height: 28 }}
            aria-label="Open PDF in new tab"
            title="Open in new tab"
          >
            <ExternalLink size={14} strokeWidth={1.65} />
          </a>
          <a
            href={downloadUrl}
            download={filename}
            className="btn btn-ghost btn-icon"
            style={{ width: 28, height: 28 }}
            aria-label="Download PDF"
            title="Download"
          >
            <Download size={14} strokeWidth={1.65} />
          </a>
        </div>
      )}
    </div>
  );
}
