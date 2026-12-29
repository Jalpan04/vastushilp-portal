"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const HIGHLIGHT_MS = 2400;

function findHighlightTarget(hl: string, hash: string): HTMLElement | null {
  if (hash && hash.length > 1) {
    const id = decodeURIComponent(hash.slice(1));
    const byId = document.getElementById(id);
    if (byId) return byId;
  }

  if (hl) {
    const exact = document.querySelector<HTMLElement>(`[data-hl-id="${CSS.escape(hl)}"]`);
    if (exact) return exact;

    const needle = hl.trim().toLowerCase();
    // Skip opaque ID keys like "file-12" from matching arbitrary page text
    if (needle.length >= 2 && !/^(file|drawing|notice|tx|form)-\S+$/i.test(needle)) {
      const selectorGroups = [
        "main a.card, main .card, main tbody tr",
        "main h2, main h3, main li, main p",
      ];
      for (const sel of selectorGroups) {
        const candidates = Array.from(document.querySelectorAll<HTMLElement>(sel));
        const match = candidates.find((el) => (el.textContent || "").toLowerCase().includes(needle));
        if (match) return match;
      }
    }
  }

  return null;
}

export function SearchHighlighter() {
  const pathname = usePathname();

  useEffect(() => {
    // Always clear any legacy sticky highlight key
    try {
      sessionStorage.removeItem("sangath_hl_text");
    } catch {}

    const run = (fromSearch = false) => {
      const url = new URL(window.location.href);
      const hl = (url.searchParams.get("hl") || "").trim();
      const hash = url.hash;
      // Only highlight when arriving from Search (?hl= or explicit event), never on plain TOC hash links
      if (!hl && !fromSearch) return;

      let attempts = 0;
      const maxAttempts = 20;
      let clearTimer: number | null = null;
      let pollTimer: number | null = null;

      const tryHighlight = () => {
        const target = findHighlightTarget(hl, hash);
        if (target) {
          // Only scroll if the target is actually outside the visible viewport
          const r = target.getBoundingClientRect();
          const headerOffset = 72;
          const isVisible = r.top >= headerOffset && r.bottom <= window.innerHeight - 16;
          if (!isVisible) {
            target.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }

          target.classList.remove("search-hit-flash");
          void target.offsetWidth;
          target.classList.add("search-hit-flash");

          if (hl) {
            const cleanUrl = new URL(window.location.href);
            cleanUrl.searchParams.delete("hl");
            window.history.replaceState(null, "", `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
          }

          clearTimer = window.setTimeout(() => {
            target.classList.remove("search-hit-flash");
          }, HIGHLIGHT_MS);
          return;
        }

        attempts += 1;
        if (attempts < maxAttempts) {
          pollTimer = window.setTimeout(tryHighlight, 100);
        }
      };

      pollTimer = window.setTimeout(tryHighlight, 60);

      return () => {
        if (pollTimer !== null) window.clearTimeout(pollTimer);
        if (clearTimer !== null) window.clearTimeout(clearTimer);
      };
    };

    let cleanup = run(false);
    const onHighlight = () => {
      cleanup?.();
      cleanup = run(true);
    };
    window.addEventListener("sangath:highlight", onHighlight);
    return () => {
      cleanup?.();
      window.removeEventListener("sangath:highlight", onHighlight);
    };
  }, [pathname]);

  return null;
}
