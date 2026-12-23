"use client";

import { useEffect } from "react";

const SPOTLIGHT_SELECTOR = ".form-hub-card.card-interactive, .notice-lead-card, .notice-compact-card";

/**
 * Lightweight global pointer tracker for the monochrome Cursor Drafting Spotlight.
 * Updates --mx / --my CSS custom properties directly on hovered cards with zero React re-renders.
 */
export function DraftingSpotlight() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const onPointerMove = (e: PointerEvent) => {
      const target = e.target as Element | null;
      const card = target?.closest<HTMLElement>(SPOTLIGHT_SELECTOR);
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${(e.clientX - rect.left).toFixed(0)}px`);
      card.style.setProperty("--my", `${(e.clientY - rect.top).toFixed(0)}px`);
    };

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => document.removeEventListener("pointermove", onPointerMove);
  }, []);

  return null;
}
