"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Eye, History, Search, X } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Accordion } from "@/components/ui/Accordion";
import { DocumentViewer, type DocumentViewerTarget } from "@/components/ui/DocumentViewer";
import { HairlineFigure } from "@/components/ui/HairlineFigure";
import { formatBytes, formatDate } from "@/lib/format";

export interface FileEntry {
  id: number;
  title: string;
  description: string;
  category: string;
  subcategory: string;
  project_tag: string;
  version: string;
  storage_type: "local" | "gdrive";
  original_name: string;
  size_bytes: number;
  visibility: "guest" | "employee";
  is_current: number;
  supersedes_id: number | null;
  created_at: string;
}

interface FileLibraryViewProps {
  category: string;
  title?: string;
  showVersion?: boolean;
  emptyText?: string;
  fixedSubcategory?: string;
}

// Only formats that render with 100% native fidelity in the browser.
// Office (.docx, .xlsx, .xls, .pptx), BIM/CAD (.ifc, .pln, .pla, .mod, .dwg), and Apple/Adobe binaries download directly.
const PREVIEWABLE_EXTS = new Set([
  "pdf", "csv", "tsv", "zip",
  "png", "jpg", "jpeg", "webp", "gif", "svg", "bmp",
  "txt", "md", "json", "xml", "log", "yml", "yaml",
]);

function getFileExt(filename: string): string {
  const parts = (filename || "").trim().split(".");
  if (parts.length < 2) return "FILE";
  return parts[parts.length - 1].toUpperCase();
}

function isPreviewable(filename: string): boolean {
  const parts = (filename || "").toLowerCase().split(".");
  if (parts.length < 2) return false;
  return PREVIEWABLE_EXTS.has(parts[parts.length - 1]);
}

export function FileLibraryView({
  category,
  title,
  showVersion = false,
  emptyText = "No files available in this section yet.",
  fixedSubcategory,
}: FileLibraryViewProps) {
  const { role } = useAuth();
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [query, setQuery] = useState("");
  const [subFilter, setSubFilter] = useState("All");
  const [showArchive, setShowArchive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [viewerTarget, setViewerTarget] = useState<DocumentViewerTarget | null>(null);

  const openViewer = (f: FileEntry) => {
    setViewerTarget({
      title: f.title,
      filename: f.original_name || f.title,
      previewUrl: `/api/files/${f.id}/preview`,
      downloadUrl: `/api/files/${f.id}/download`,
      inlineUrl: `/api/files/${f.id}/download?inline=1`,
      sizeBytes: f.size_bytes,
    });
  };

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ category, history: "1" });
      const res = await fetch(`/api/files?${qs.toString()}`, { cache: "no-store", signal });
      if (signal?.aborted) return;
      if (res.ok) {
        const data = (await res.json()) as { files: FileEntry[] };
        if (!signal?.aborted) setFiles(data.files || []);
      } else {
        setFiles([]);
      }
    } catch {
      if (!signal?.aborted) setFiles([]);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    const controller = new AbortController();
    setSubFilter("All");
    setFiles([]);
    void load(controller.signal);
    return () => controller.abort();
  }, [load, role]);

  const subcategories = useMemo(
    () => (fixedSubcategory ? [] : ["All", ...Array.from(new Set(files.map((f) => f.subcategory).filter(Boolean)))]),
    [files, fixedSubcategory]
  );

  const q = query.trim().toLowerCase();

  const matchesFilter = useCallback(
    (f: FileEntry) => {
      if (fixedSubcategory && f.subcategory !== fixedSubcategory) return false;
      if (!fixedSubcategory && subFilter !== "All" && f.subcategory !== subFilter) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        (f.description || "").toLowerCase().includes(q) ||
        (f.subcategory || "").toLowerCase().includes(q) ||
        (f.project_tag || "").toLowerCase().includes(q) ||
        (f.original_name || "").toLowerCase().includes(q)
      );
    },
    [fixedSubcategory, subFilter, q]
  );

  const currentFiles = useMemo(
    () => files.filter((f) => f.is_current === 1 && matchesFilter(f)),
    [files, matchesFilter]
  );
  const archivedFiles = useMemo(
    () => files.filter((f) => f.is_current === 0 && matchesFilter(f)),
    [files, matchesFilter]
  );
  const hasArchive = archivedFiles.length > 0;

  return (
    <div>
      <div className="section-head">
        <div className="row">
          {title && <h2 className="section-label">{title}</h2>}
          {subcategories.length > 2 && (
            <div className="filter-bar">
              {subcategories.map((sc) => (
                <button
                  key={sc}
                  type="button"
                  className={`filter-chip ${subFilter === sc ? "active" : ""}`}
                  onClick={() => setSubFilter(sc)}
                >
                  {sc}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="row">
          <div className="input-search-wrap" style={{ position: "relative" }}>
            <Search size={14} strokeWidth={1.65} className="input-search-icon" />
            <input
              type="text"
              className="input-box"
              style={{ width: 210, paddingRight: query ? 28 : undefined }}
              placeholder="Filter files..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                aria-label="Clear filter"
                onClick={() => setQuery("")}
                style={{ position: "absolute", right: 2, top: "50%", transform: "translateY(-50%)" }}
              >
                <X size={13} strokeWidth={1.65} />
              </button>
            )}
          </div>
          {hasArchive && (
            <button
              type="button"
              className="btn btn-hairline btn-sm"
              onClick={() => setShowArchive((v) => !v)}
            >
              <History size={14} strokeWidth={1.65} />
              <span>{showArchive ? "Hide Previous" : `Previous (${archivedFiles.length})`}</span>
            </button>
          )}
        </div>
      </div>

      {!loading && currentFiles.length === 0 ? (
        <div className="empty-state">
          <HairlineFigure variant="sheets" size={124} />
          <div>{q ? `No files matching "${query.trim()}".` : emptyText}</div>
        </div>
      ) : (
        <div className="grid-3">
          {loading &&
            [0, 1, 2].map((i) => (
              <div key={`sk-${i}`} className="card form-hub-card" aria-hidden="true">
                <div className="skeleton-bar" />
                <div className="skeleton-bar short" />
              </div>
            ))}
          {!loading &&
            currentFiles.map((f) => {
              const ext = getFileExt(f.original_name || f.title);
              const canPreview = isPreviewable(f.original_name || f.title);
              return (
                <div
                  key={f.id}
                  data-hl-id={`file-${f.id}`}
                  className="card card-interactive form-hub-card"
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    if (canPreview) openViewer(f);
                    else window.location.href = `/api/files/${f.id}/download`;
                  }}
                >
                  <div className="stack-xs">
                    <h2 style={{ fontSize: "1.25rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
                      {f.title}
                    </h2>
                    {f.description && (
                      <p className="muted text-xs" style={{ lineHeight: 1.45 }}>
                        {f.description}
                      </p>
                    )}
                  </div>
                  <div className="row-between">
                    <span className="tabular muted text-xs">
                      {ext} · {formatBytes(f.size_bytes)}
                      {showVersion && f.version ? ` · v${f.version}` : ""}
                    </span>
                    <div className="row" style={{ gap: 4 }} onClick={(e) => e.stopPropagation()}>
                      {canPreview && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => openViewer(f)}
                          aria-label={`Preview ${f.title}`}
                        >
                          <Eye size={15} strokeWidth={1.65} />
                        </button>
                      )}
                      <a
                        href={`/api/files/${f.id}/download`}
                        className="btn btn-ghost btn-icon"
                        aria-label={`Download ${f.title}`}
                      >
                        <Download size={15} strokeWidth={1.65} />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {showArchive && hasArchive && (
        <div style={{ marginTop: 24 }}>
          <Accordion
            defaultOpenId="archived"
            items={[
              {
                id: "archived",
                title: "Previous Versions",
                meta: `${archivedFiles.length} archived`,
                content: (
                  <div className="table-wrap" style={{ marginBottom: 12 }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Title</th>
                          <th className="col-type">Type</th>
                          <th>Version</th>
                          <th className="num">Size</th>
                          <th className="num" aria-label="Download" />
                        </tr>
                      </thead>
                      <tbody>
                        {archivedFiles.map((f) => (
                          <tr key={f.id}>
                            <td className="cell-sans">{f.title}</td>
                            <td className="col-type">
                              <span className="file-ext-tag">{getFileExt(f.original_name || f.title)}</span>
                            </td>
                            <td className="muted">v{f.version}</td>
                            <td className="num muted">{formatBytes(f.size_bytes)}</td>
                            <td className="num">
                              <a
                                href={`/api/files/${f.id}/download`}
                                className="btn btn-ghost btn-icon"
                                aria-label={`Download ${f.title} v${f.version}`}
                              >
                                <Download size={15} strokeWidth={1.65} />
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}
      <DocumentViewer target={viewerTarget} onClose={() => setViewerTarget(null)} />
    </div>
  );
}
