"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Maximize2, Minimize2, X } from "lucide-react";
import { formatBytes } from "@/lib/format";

export interface ViewerImage {
  id: number;
  src: string;
  filename: string;
  sizeBytes?: number;
}

export function ImageViewer({
  images,
  index,
  onClose,
  onChangeIndex,
}: {
  images: ViewerImage[];
  index: number;
  onClose: () => void;
  onChangeIndex: (next: number) => void;
}) {
  const [actualSize, setActualSize] = useState(false);

  const open = index >= 0 && index < images.length;
  const current = open ? images[index] : null;

  useEffect(() => {
    setActualSize(false);
  }, [index]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      } else if (e.key === "ArrowLeft" && index > 0) {
        onChangeIndex(index - 1);
      } else if (e.key === "ArrowRight" && index < images.length - 1) {
        onChangeIndex(index + 1);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, index, images.length, onClose, onChangeIndex]);

  if (!open || !current) return null;

  return (
    <div
      className="img-viewer-backdrop no-print"
      role="dialog"
      aria-modal="true"
      aria-label={current.filename}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="img-viewer-frame">
        <div className="img-viewer-bar">
          <div className="row" style={{ minWidth: 0, gap: 12 }}>
            {images.length > 1 && (
              <span className="tabular muted text-xs">
                {String(index + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
              </span>
            )}
            <span className="text-sm ellipsis" data-tip={current.filename} style={{ fontWeight: 500 }}>{current.filename}</span>
            {typeof current.sizeBytes === "number" && (
              <span className="tabular muted text-xs">{formatBytes(current.sizeBytes)}</span>
            )}
          </div>

          <div className="row" style={{ gap: 6 }}>
            <button
              type="button"
              className="btn btn-hairline btn-sm"
              onClick={() => setActualSize((v) => !v)}
              data-tip={actualSize ? "Fit to frame" : "Actual size (100%)"}
            >
              {actualSize ? <Minimize2 size={13} strokeWidth={1.65} /> : <Maximize2 size={13} strokeWidth={1.65} />}
              <span>{actualSize ? "Fit" : "100%"}</span>
            </button>
            <a
              href={current.src}
              download={current.filename}
              className="btn btn-hairline btn-sm"
              data-tip="Download original"
            >
              <Download size={13} strokeWidth={1.65} />
              <span>Download</span>
            </a>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={onClose}
              aria-label="Close image viewer"
              data-tip="Close (Esc)"
            >
              <X size={16} strokeWidth={1.65} />
            </button>
          </div>
        </div>

        <div className={`img-viewer-stage ${actualSize ? "actual" : ""}`}>
          {images.length > 1 && index > 0 && (
            <button
              type="button"
              className="img-viewer-nav prev"
              onClick={() => onChangeIndex(index - 1)}
              aria-label="Previous image"
            >
              <ChevronLeft size={18} strokeWidth={1.65} />
            </button>
          )}

          <img
            src={current.src}
            alt={current.filename}
            className={`img-viewer-img ${actualSize ? "actual" : ""}`}
            onClick={() => setActualSize((v) => !v)}
          />

          {images.length > 1 && index < images.length - 1 && (
            <button
              type="button"
              className="img-viewer-nav next"
              onClick={() => onChangeIndex(index + 1)}
              aria-label="Next image"
            >
              <ChevronRight size={18} strokeWidth={1.65} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
