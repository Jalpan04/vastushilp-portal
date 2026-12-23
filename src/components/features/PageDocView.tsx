"use client";

import React, { useEffect, useState } from "react";
import { Lock, Printer, Search } from "lucide-react";
import { MarkdownView, extractHeadings } from "@/components/ui/MarkdownView";
import { PrintHeader } from "@/components/ui/PrintHeader";
import { useAuth } from "@/components/providers/AuthProvider";
import { FloodButton, Spinner } from "@/components/ui/Button";
import { formatDate } from "@/lib/format";

interface PageData {
  slug: string;
  title: string;
  content: string;
  version: string;
  visibility: "guest" | "employee";
  updated_at: string;
}

export function PageDocView({
  slug,
  showToc = false,
  showSearch = false,
  showPrint = false,
  showVersion = false,
  fallbackTitle,
}: {
  slug: string;
  showToc?: boolean;
  showSearch?: boolean;
  showPrint?: boolean;
  showVersion?: boolean;
  fallbackTitle?: string;
}) {
  const { role, openSignIn } = useAuth();
  const [page, setPage] = useState<PageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorStatus(null);
    fetch(`/api/pages/${encodeURIComponent(slug)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          setErrorStatus(res.status);
          setPage(null);
          return;
        }
        const data = (await res.json()) as { page: PageData };
        setPage(data.page);
      })
      .catch(() => {
        if (active) setErrorStatus(500);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, role]);

  if (loading) {
    return (
      <div className="row muted" style={{ padding: "32px 0" }}>
        <Spinner />
        <span>Loading document...</span>
      </div>
    );
  }

  if (errorStatus === 403) {
    return (
      <div className="access-gate">
        <div className="row" style={{ marginBottom: 10 }}>
          <Lock size={18} strokeWidth={1.65} />
          <h2>Employee Access Required</h2>
        </div>
        <p className="secondary text-sm" style={{ marginBottom: 16 }}>
          {fallbackTitle || "This document"} is restricted to staff signed in with an official{" "}
          <strong>@vssangath.org</strong> account.
        </p>
        <FloodButton size="sm" onClick={openSignIn}>
          Sign In to Read
        </FloodButton>
      </div>
    );
  }

  if (!page) {
    return <p className="muted">Document not found.</p>;
  }

  const headings = showToc ? extractHeadings(page.content) : [];
  const showToolbar = showVersion || showSearch || showPrint;

  return (
    <div>
      <PrintHeader
        docTitle={page.title}
        refNo={showVersion ? `v${page.version}` : undefined}
        date={formatDate(page.updated_at)}
      />

      {showToolbar && (
        <div className="row-between no-print" style={{ paddingBottom: 14, marginBottom: 24, borderBottom: "1px solid var(--hairline)" }}>
          <div className="tabular muted text-xs">
            {showVersion ? `Version ${page.version} · Updated ${formatDate(page.updated_at)}` : `Updated ${formatDate(page.updated_at)}`}
          </div>
          <div className="row">
            {showSearch && (
              <div className="input-search-wrap">
                <Search size={14} strokeWidth={1.65} className="input-search-icon" />
                <input
                  type="text"
                  className="input-box"
                  style={{ width: 200 }}
                  placeholder="Find in page..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            )}
            {showPrint && (
              <button type="button" className="btn btn-hairline btn-sm" onClick={() => window.print()}>
                <Printer size={14} strokeWidth={1.65} />
                <span>Print</span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className={showToc && headings.length > 0 ? "doc-layout" : undefined}>
        {showToc && headings.length > 0 && (
          <aside className="doc-toc no-print">
            <div className="section-label" style={{ marginBottom: 10 }}>Contents</div>
            <nav className="doc-toc-list">
              {headings.map((h) => (
                <a key={h.id} href={`#${h.id}`} className={`doc-toc-link ${h.level === 3 ? "nested" : ""}`}>
                  {h.text}
                </a>
              ))}
            </nav>
          </aside>
        )}
        <MarkdownView content={page.content} highlight={query} />
      </div>
    </div>
  );
}
