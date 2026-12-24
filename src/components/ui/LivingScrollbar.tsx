"use client";

import React, { useEffect, useRef, useState } from "react";

export function LivingScrollbar() {
  const [thumb, setThumb] = useState({ visible: false, top: 0, height: 48, stretch: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ y: number; scrollY: number } | null>(null);
  const snapTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let raf = 0;
    const sync = () => {
      raf = 0;
      const doc = document.documentElement;
      const viewH = window.innerHeight;
      const scrollH = doc.scrollHeight;
      if (scrollH <= viewH + 8) {
        setThumb((prev) => (prev.visible ? { ...prev, visible: false, stretch: 0 } : prev));
        return;
      }
      const trackH = viewH - 24;
      const h = Math.max(36, Math.round((viewH / scrollH) * trackH));
      const maxScroll = scrollH - viewH;
      const ratio = maxScroll > 0 ? Math.max(0, Math.min(1, window.scrollY / maxScroll)) : 0;
      const top = Math.round(ratio * (trackH - h));
      setThumb((prev) =>
        prev.visible && prev.top === top && prev.height === h && prev.stretch === 0
          ? prev
          : { visible: true, top, height: h, stretch: 0 }
      );
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(sync);
    };

    sync();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: MouseEvent) => {
      const start = dragStartRef.current;
      if (!start) return;
      const doc = document.documentElement;
      const viewH = window.innerHeight;
      const scrollH = doc.scrollHeight;
      const trackH = viewH - 24;
      const maxThumb = Math.max(1, trackH - thumb.height);
      const maxScroll = Math.max(0, scrollH - viewH);
      const deltaY = e.clientY - start.y;
      const rawScroll = start.scrollY + (deltaY / maxThumb) * maxScroll;
      if (rawScroll < 0) {
        setThumb((prev) => ({ ...prev, stretch: -Math.min(12, Math.abs(rawScroll) * 0.05) }));
      } else if (rawScroll > maxScroll) {
        setThumb((prev) => ({ ...prev, stretch: Math.min(12, (rawScroll - maxScroll) * 0.05) }));
      } else {
        setThumb((prev) => (prev.stretch !== 0 ? { ...prev, stretch: 0 } : prev));
      }
      window.scrollTo({ top: Math.max(0, Math.min(maxScroll, rawScroll)), behavior: "instant" as ScrollBehavior });
    };
    const onUp = () => {
      setDragging(false);
      dragStartRef.current = null;
      setThumb((prev) => ({ ...prev, stretch: 0 }));
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [dragging, thumb.height]);

  if (!thumb.visible) return null;

  const adjustedHeight = Math.max(24, thumb.height - Math.abs(thumb.stretch));
  const adjustedTop = thumb.stretch > 0 ? thumb.top + thumb.stretch : thumb.top;

  return (
    <div className={`living-rail no-print ${dragging ? "dragging" : ""}`} aria-hidden="true">
      <div
        className="living-rail-thumb"
        style={{
          transform: `translateY(${adjustedTop}px)`,
          height: adjustedHeight,
          transition: dragging ? "width 160ms var(--ease-expo), background-color 160ms ease" : "transform 220ms var(--ease-expo), height 220ms var(--ease-expo), width 160ms var(--ease-expo), background-color 160ms ease",
        }}
        onMouseDown={(e) => {
          e.preventDefault();
          dragStartRef.current = { y: e.clientY, scrollY: window.scrollY };
          setDragging(true);
        }}
      />
    </div>
  );
}
