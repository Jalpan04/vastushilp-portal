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
        setThumb((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      const trackH = viewH - 24;
      const h = Math.max(36, Math.round((viewH / scrollH) * trackH));
      const maxScroll = scrollH - viewH;
      const ratio = maxScroll > 0 ? window.scrollY / maxScroll : 0;
      const top = Math.round(ratio * (trackH - h));
      setThumb((prev) => ({ ...prev, visible: true, top, height: h }));
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(sync);
    };

    const onWheel = (e: WheelEvent) => {
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) return;
      const atTop = window.scrollY <= 0 && e.deltaY < 0;
      const atBottom = window.scrollY >= maxScroll - 1 && e.deltaY > 0;
      if (atTop || atBottom) {
        const resistance = Math.min(10, Math.abs(e.deltaY) * 0.08);
        setThumb((prev) => ({ ...prev, stretch: atTop ? -resistance : resistance }));
        if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
        snapTimerRef.current = window.setTimeout(() => {
          setThumb((prev) => ({ ...prev, stretch: 0 }));
        }, 160);
      }
    };

    sync();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      if (raf) cancelAnimationFrame(raf);
      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("wheel", onWheel);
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
