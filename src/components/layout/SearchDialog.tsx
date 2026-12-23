"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSearch } from "@/components/providers/SearchProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import { usePresence } from "@/lib/usePresence";

interface SearchHit {
  type: string;
  title: string;
  meta: string;
  href: string;
}

const DEFAULT_SHORTCUTS: SearchHit[] = [
  { type: "Page", title: "Announcements", meta: "Home", href: "/" },
  { type: "Page", title: "Travel & Reimbursement", meta: "Work", href: "/forms/travel" },
  { type: "Page", title: "Leave Request", meta: "Work", href: "/forms/leave" },
  { type: "Page", title: "Employee Handover", meta: "Work", href: "/forms/handover" },
  { type: "Page", title: "CV", meta: "Work", href: "/forms/cv" },
  { type: "Page", title: "Onboarding (Read Me)", meta: "Work", href: "/onboarding" },
  { type: "Page", title: "Meetings", meta: "Work", href: "/rooms" },
  { type: "Page", title: "Architecture", meta: "Library", href: "/documents/architecture" },
  { type: "Page", title: "Engineering", meta: "Library", href: "/documents/engineering" },
  { type: "Page", title: "Graphics & Communication", meta: "Library", href: "/documents/graphics" },
  { type: "Page", title: "Software & AI", meta: "Library", href: "/documents/software-ai" },
  { type: "Page", title: "Tenders", meta: "Library", href: "/documents/tenders" },
  { type: "Page", title: "Misc", meta: "Library", href: "/documents/misc" },
];

export function SearchDialog() {
  const { searchOpen, closeSearch } = useSearch();
  const { role } = useAuth();
  const { mounted, closing } = usePresence(searchOpen, 160);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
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
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = (await res.json()) as { results: SearchHit[] };
          setResults(data.results || []);
          setActiveIndex(0);
        }
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [query, searchOpen]);

  if (!mounted) return null;

  const list = query.trim()
    ? results
    : [
        ...DEFAULT_SHORTCUTS,
        ...(role === "admin" ? [{ type: "Admin", title: "Admin Panel", meta: "/admin", href: "/admin" }] : []),
      ];

  const go = (href: string) => {
    closeSearch();
    router.push(href);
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
        go(target.href);
      }
    }
  };

  return (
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
                onClick={() => go(hit.href)}
              >
                <span className="ellipsis" data-tip={hit.title}>{hit.title}</span>
                <span className="tabular text-xs" style={{ opacity: 0.65, flexShrink: 0 }}>
                  {hit.type}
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
  );
}
