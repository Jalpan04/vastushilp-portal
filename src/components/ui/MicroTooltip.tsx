"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface TipState {
  text: string;
  x: number;
  y: number;
  below: boolean;
  visible: boolean;
}

export function MicroTooltip() {
  const [mounted, setMounted] = useState(false);
  const [tip, setTip] = useState<TipState>({ text: "", x: 0, y: 0, below: false, visible: false });
  const activeElRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setMounted(true);

    const hide = () => {
      activeElRef.current = null;
      setTip((prev) => (prev.visible ? { ...prev, visible: false } : prev));
    };

    const onMouseOver = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest?.("[data-tip]") as HTMLElement | null;
      if (!target) {
        if (activeElRef.current) hide();
        return;
      }
      const text = target.getAttribute("data-tip")?.trim();
      if (!text) {
        hide();
        return;
      }
      // For .ellipsis elements that aren't actually truncated and match their own text, skip redundant tooltip
      if (
        target.classList.contains("ellipsis") &&
        target.scrollWidth <= target.clientWidth + 1 &&
        target.textContent?.trim() === text
      ) {
        hide();
        return;
      }
      if (activeElRef.current === target) return;
      activeElRef.current = target;
      const rect = target.getBoundingClientRect();
      const below = rect.top < 38;
      const estHalf = Math.min(180, Math.max(36, text.length * 3.4));
      const clampedX = Math.min(window.innerWidth - estHalf - 10, Math.max(estHalf + 10, rect.left + rect.width / 2));
      const y = below ? rect.bottom + 6 : rect.top - 6;
      setTip({ text, x: clampedX, y, below, visible: true });
    };

    const onMouseOut = (e: MouseEvent) => {
      if (!activeElRef.current) return;
      const related = e.relatedTarget as Node | null;
      if (related && activeElRef.current.contains(related)) return;
      hide();
    };

    document.addEventListener("mouseover", onMouseOver, { passive: true });
    document.addEventListener("mouseout", onMouseOut, { passive: true });
    document.addEventListener("mousedown", hide, { passive: true });
    window.addEventListener("scroll", hide, { capture: true, passive: true });
    window.addEventListener("blur", hide);

    return () => {
      document.removeEventListener("mouseover", onMouseOver);
      document.removeEventListener("mouseout", onMouseOut);
      document.removeEventListener("mousedown", hide);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("blur", hide);
    };
  }, []);

  if (!mounted || !tip.text) return null;

  return createPortal(
    <div
      className={`micro-tooltip no-print ${tip.visible ? "visible" : ""} ${tip.below ? "below" : ""}`}
      style={{ left: tip.x, top: tip.y }}
      role="tooltip"
      aria-hidden={!tip.visible}
    >
      {tip.text}
    </div>,
    document.body
  );
}
