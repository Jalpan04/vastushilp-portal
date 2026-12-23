"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Eye, History, Search, X } from "lucide-react";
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
  const [sortBy, setSortBy] = useState<"title" | "type" | "created_at" | "size_bytes">("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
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

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(col);
      setSortDir(col === "title" || col === "type" ? "asc" : "desc");
    }
  };

  const SortIcon = ({ col }: { col: typeof sortBy }) =>
    sortBy !== col ? (
      <ArrowUpDown size={12} strokeWidth={1.65} className="muted" />
    ) : sortDir === "asc" ? (
      <ArrowUp size={12} strokeWidth={1.65} />
    ) : (
      <ArrowDown size={12} strokeWidth={1.65} />
    );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ category, history: "1" });
      const res = await fetch(`/api/files?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { files: FileEntry[] };
        setFiles(data.files || []);
      }
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    setSubFilter("All");
    void load();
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
        <div className="table-wrap">
          <table className="data-table file-table">
            <thead>
              <tr>
                <th>
                  <button type="button" className="sort-th" onClick={() => toggleSort("title")}>
                    Title <SortIcon col="title" />
                  </button>
                </th>
                <th className="col-type">
                  <button type="button" className="sort-th" onClick={() => toggleSort("type")}>
                    Type <SortIcon col="type" />
                  </button>
                </th>
                {showVersion && <th className="col-version">Version</th>}
                <th className="col-date">
                  <button type="button" className="sort-th" onClick={() => toggleSort("created_at")}>
                    Updated <SortIcon col="created_at" />
                  </button>
                </th>
                <th className="num col-size">
                  <button type="button" className="sort-th" onClick={() => toggleSort("size_bytes")}>
                    Size <SortIcon col="size_bytes" />
                  </button>
                </th>
                <th className="num col-actions" aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {loading &&
                [0, 1].map((row) => (
                  <tr key={`sk-${row}`} aria-hidden="true">
                    <td><div className="skeleton-bar" /></td>
                    <td className="col-type"><div className="skeleton-bar short" /></td>
                    {showVersion && <td className="col-version"><div className="skeleton-bar short" /></td>}
                    <td className="col-date"><div className="skeleton-bar short" /></td>
                    <td className="col-size"><div className="skeleton-bar short" style={{ marginLeft: "auto" }} /></td>
                    <td className="col-actions" />
                  </tr>
                ))}
              {!loading &&
                [...currentFiles]
                  .sort((a, b) => {
                    if (sortBy === "size_bytes") {
                      return sortDir === "asc" ? a.size_bytes - b.size_bytes : b.size_bytes - a.size_bytes;
                    }
                    if (sortBy === "type") {
                      const ae = getFileExt(a.original_name || a.title);
                      const be = getFileExt(b.original_name || b.title);
                      return sortDir === "asc" ? ae.localeCompare(be) : be.localeCompare(ae);
                    }
                    const av = String(a[sortBy] || "");
                    const bv = String(b[sortBy] || "");
                    return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
                  })
                  .map((f) => {
                    const ext = getFileExt(f.original_name || f.title);
                    const canPreview = isPreviewable(f.original_name || f.title);
                    return (
                    <tr key={f.id}>
                      <td className="cell-sans">
                        {canPreview ? (
                          <button
                            type="button"
                            onClick={() => openViewer(f)}
                            className="link-underline"
                            style={{
                              fontWeight: 500,
                              background: "none",
                              border: "none",
                              padding: 0,
                              cursor: "pointer",
                              textAlign: "left",
                              color: "var(--ink)",
                              font: "inherit",
                            }}
                          >
                            {f.title}
                          </button>
                        ) : (
                          <a href={`/api/files/${f.id}/download`} className="link-underline" style={{ fontWeight: 500 }}>
                            {f.title}
                          </a>
                        )}
                        {f.description && (
                          <div className="muted ellipsis text-xs" data-tip={f.description}>{f.description}</div>
                        )}
                      </td>
                      <td className="col-type">
                        <span className="file-ext-tag">{ext}</span>
                      </td>
                      {showVersion && <td className="muted col-version">v{f.version}</td>}
                      <td className="muted col-date">{formatDate(f.created_at)}</td>
                      <td className="num muted col-size">{formatBytes(f.size_bytes)}</td>
                      <td className="num col-actions">
                        <div className="row" style={{ justifyContent: "flex-end", gap: 2 }}>
                          {canPreview && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon"
                              onClick={() => openViewer(f)}
                              aria-label={`Preview ${f.title}`}
                              data-tip="Preview"
                            >
                              <Eye size={15} strokeWidth={1.65} />
                            </button>
                          )}
                          <a
                            href={`/api/files/${f.id}/download`}
                            className="btn btn-ghost btn-icon"
                            aria-label={`Download ${f.title}`}
                            data-tip="Download"
                          >
                            <Download size={15} strokeWidth={1.65} />
                          </a>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
            </tbody>
          </table>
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
