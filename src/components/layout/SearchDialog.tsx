"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSearch } from "@/components/providers/SearchProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import { hasConsoleAccess } from "@/lib/roles";
import { usePresence } from "@/lib/usePresence";
import { DocumentViewer, type DocumentViewerTarget } from "@/components/ui/DocumentViewer";

interface SearchHit {
  type: string;
  title: string;
  meta: string;
  href: string;
  preview?: DocumentViewerTarget;
}

interface PageEntry extends SearchHit {
  keywords?: string;
}

const ALL_PORTAL_PAGES: PageEntry[] = [
  { type: "Page", title: "Announcements", meta: "Home", href: "/", keywords: "notices updates studio home" },
  { type: "Page", title: "Reimbursements", meta: "Work", href: "/work/reimbursement", keywords: "travel food material claim expense" },
  { type: "Page", title: "Travel Reimbursement", meta: "Work", href: "/work/reimbursement/travel", keywords: "km transport site visit" },
  { type: "Page", title: "Food Reimbursement", meta: "Work", href: "/work/reimbursement/food", keywords: "meal lunch dinner bill" },
  { type: "Page", title: "Material Reimbursement", meta: "Work", href: "/work/reimbursement/material", keywords: "stationery model supplies" },
  { type: "Page", title: "Leave Request", meta: "Work", href: "/work/leave", keywords: "holiday sick casual absence" },
  { type: "Page", title: "CV", meta: "Work", href: "/work/cv", keywords: "curriculum vitae resume profile export" },
  { type: "Page", title: "Onboarding", meta: "Work", href: "/onboarding", keywords: "day 1 printer lan setup checklist" },
  { type: "Page", title: "Deboarding", meta: "Work", href: "/work/deboarding", keywords: "exit handover deboarding checklist experience letter" },
  { type: "Page", title: "Handover Checklist", meta: "Work / Deboarding", href: "/work/deboarding/checklist", keywords: "exit transfer keys server files bim archicad project status" },
  { type: "Page", title: "Experience Letter", meta: "Work / Deboarding", href: "/work/deboarding/experience-letter", keywords: "experience certificate work letter relieving" },
  { type: "Page", title: "Meetings", meta: "Work", href: "/meetings", keywords: "schedule room calendar block" },
  { type: "Page", title: "Inbox", meta: "Work", href: "/inbox", keywords: "inbox submissions status revision history claims" },
  { type: "Page", title: "Architecture", meta: "Library", href: "/library/architecture" },
  { type: "Page", title: "Archicad Standards", meta: "Library / Architecture", href: "/library/architecture/archicad-standards", keywords: "work environment profile 24" },
  { type: "Page", title: "Archicad Shortcuts", meta: "Library / Architecture", href: "/library/architecture/archicad-standards/shortcuts", keywords: "keyboard cheat sheet xml preset" },
  { type: "Page", title: "3D Modelling Tips & Hacks", meta: "Library / Architecture", href: "/library/architecture/archicad-standards/3d-modelling", keywords: "bim modelling workflow guide" },
  { type: "Page", title: "Documentation Standards", meta: "Library / Architecture", href: "/library/architecture/documentation-standards", keywords: "template drawing list transmittal gfc site visit snaglist mom" },
  { type: "Page", title: "Engineering", meta: "Library", href: "/library/engineering" },
  { type: "Page", title: "Data Sheets", meta: "Library / Engineering", href: "/library/engineering/data-sheets", keywords: "rds oem mepf phe cctv access control" },
  { type: "Page", title: "BOQ", meta: "Library / Engineering", href: "/library/engineering/boq", keywords: "rate analysis electrical boq" },
  { type: "Page", title: "Vendor List", meta: "Library / Engineering", href: "/library/engineering/vendor-list", keywords: "vendors directory" },
  { type: "Page", title: "Terms of Contract", meta: "Library / Engineering", href: "/library/engineering/terms-of-contract" },
  { type: "Page", title: "Graphics & Communication", meta: "Library", href: "/library/graphics" },
  { type: "Page", title: "Email Response Letters", meta: "Library / Graphics", href: "/library/graphics/email-response", keywords: "project report keynote instagram email company profile" },
  { type: "Page", title: "Instagram Templates", meta: "Library / Graphics", href: "/library/graphics/social-media", keywords: "social media" },
  { type: "Page", title: "Software & AI", meta: "Library", href: "/library/software-ai", keywords: "github file folder setup nbc chatbot archicad inspection plugin" },
  { type: "Page", title: "Prompt Bank", meta: "Library / Software & AI", href: "/library/software-ai/prompt-bank", keywords: "rendering drawing qa ai prompts copy" },
  { type: "Page", title: "Gemini Render Styles", meta: "Library / Software & AI", href: "/library/software-ai/gemini-styles", keywords: "bhalka foyer render style" },
  { type: "Page", title: "Tenders", meta: "Library", href: "/library/tenders" },
  { type: "Page", title: "Documents to Apply", meta: "Library / Tenders", href: "/library/tenders/documents-to-apply", keywords: "experience certificate cv green rating project list" },
  { type: "Page", title: "Misc", meta: "Library", href: "/library/misc" },
  { type: "Page", title: "Email Signature", meta: "Library / Misc", href: "/signature", keywords: "html signature outlook" },
  { type: "Page", title: "Project Report", meta: "Work / Format", href: "/work/project-report", keywords: "indesign dyp pdf" },
  { type: "Page", title: "Site Visit Report", meta: "Work / Format", href: "/work/site-report", keywords: "ppt key" },
  { type: "Page", title: "Snag List", meta: "Work / Format", href: "/work/snag", keywords: "ppt key" },
  { type: "Page", title: "Minutes of Meeting (MOM)", meta: "Work / Format", href: "/work/mom", keywords: "mom meeting notes" },
  { type: "Page", title: "Portal Readme", meta: "Help", href: "/readme", keywords: "help guide manual" },
];

const DEFAULT_SHORTCUTS: SearchHit[] = ALL_PORTAL_PAGES.filter((p) =>
  ["/", "/work/reimbursement", "/work/leave", "/work/deboarding", "/work/cv", "/onboarding", "/meetings", "/library/architecture", "/library/engineering", "/library/graphics", "/library/software-ai", "/library/tenders", "/library/misc"].includes(p.href)
);

export function SearchDialog() {
  const { searchOpen, closeSearch } = useSearch();
  const { role } = useAuth();
  const { mounted, closing } = usePresence(searchOpen, 160);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewerTarget, setViewerTarget] = useState<DocumentViewerTarget | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (searchOpen) {
      setQuery("");
      setResults([]);
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setActiveIndex(0);
      return;
    }
    const ql = trimmed.toLowerCase();
    const pageHits: SearchHit[] = ALL_PORTAL_PAGES.filter(
      (p) =>
        p.title.toLowerCase().includes(ql) ||
        p.meta.toLowerCase().includes(ql) ||
        (p.keywords || "").toLowerCase().includes(ql)
    ).slice(0, 6);

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (res.ok) {
          const data = (await res.json()) as { results: SearchHit[] };
          if (controller.signal.aborted) return;
          const seen = new Set(pageHits.map((h) => h.href));
          const merged = [...pageHits, ...(data.results || []).filter((r) => !seen.has(r.href))];
          setResults(merged);
          setActiveIndex(0);
        } else {
          setResults(pageHits);
          setActiveIndex(0);
        }
      } catch {
        if (!controller.signal.aborted) setResults(pageHits);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 120);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, searchOpen]);

  const list = query.trim()
    ? results
    : [
        ...DEFAULT_SHORTCUTS,
        ...(hasConsoleAccess(role) ? [{ type: "Console", title: "Console", meta: "/admin", href: "/admin" }] : []),
      ];

  const selectHit = (hit: SearchHit) => {
    closeSearch();
    if (hit.preview) {
      setViewerTarget(hit.preview);
      return;
    }
    const targetUrl = new URL(hit.href, window.location.origin);
    // Attach title text fallback for pages that render static cards/headings without data-hl-id
    if (!targetUrl.searchParams.has("hl") && !targetUrl.hash && hit.type !== "Console" && hit.type !== "Page") {
      targetUrl.searchParams.set("hl", hit.title);
    }
    const finalHref = `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`;
    if (targetUrl.pathname === window.location.pathname) {
      window.history.pushState(null, "", finalHref);
      window.dispatchEvent(new Event("sangath:highlight"));
      return;
    }
    router.push(finalHref);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (list.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => {
        const next = (prev + 1) % list.length;
        listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
        return next;
      });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => {
        const next = (prev - 1 + list.length) % list.length;
        listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
        return next;
      });
    } else if (e.key === "Enter") {
      const target = list[activeIndex];
      if (target) {
        e.preventDefault();
        selectHit(target);
      }
    }
  };

  return (
    <>
      {mounted && (
        <div
          className={`search-overlay no-print ${closing ? "closing" : ""}`}
          onClick={closeSearch}
          role="dialog"
          aria-modal="true"
          aria-label="Search portal"
        >
          <div className={`search-dialog ${closing ? "closing" : ""}`} onClick={(e) => e.stopPropagation()}>
            <input
              ref={inputRef}
              className="search-input"
              placeholder="Search notices, standards, drawings, forms..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <div ref={listRef} className="search-results" role="listbox">
              {loading && <div className="tabular muted text-xs" style={{ padding: "12px 16px" }}>Searching...</div>}
              {!loading && list.length === 0 && (
                <div className="tabular muted text-xs" style={{ padding: "16px" }}>
                  No matches for &ldquo;{query}&rdquo;.
                </div>
              )}
              {!loading &&
                list.map((hit, i) => (
                  <button
                    key={`${hit.type}-${hit.href}-${i}`}
                    type="button"
                    role="option"
                    aria-selected={i === activeIndex}
                    className={`search-result-item ${i === activeIndex ? "active" : ""}`}
                    onMouseEnter={() => setActiveIndex(i)}
                    onClick={() => selectHit(hit)}
                  >
                    <span className="ellipsis" data-tip={hit.title}>{hit.title}</span>
                    <span className="tabular text-xs" style={{ opacity: 0.65, flexShrink: 0 }}>
                      {hit.preview ? `Open ${hit.type}` : hit.type}
                    </span>
                  </button>
                ))}
            </div>
            <div className="search-footer row-between tabular muted">
              <span>↑↓ Navigate · ↵ Open</span>
              <span>ESC to close</span>
            </div>
          </div>
        </div>
      )}
      <DocumentViewer target={viewerTarget} onClose={() => setViewerTarget(null)} />
    </>
  );
}
