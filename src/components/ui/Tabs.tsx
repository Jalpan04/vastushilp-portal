"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}

export function Tabs({ items, activeId, onChange, className = "" }: TabsProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [activePos, setActivePos] = useState<{ x: number; w: number }>({ x: 0, w: 0 });
  const [ready, setReady] = useState(false);
  const [hoverPos, setHoverPos] = useState<{ x: number; w: number; o: number }>({ x: 0, w: 0, o: 0 });

  const syncActive = useCallback(() => {
    const wrap = wrapRef.current;
    const btn = btnRefs.current[activeId];
    if (!wrap || !btn) return;
    const wRect = wrap.getBoundingClientRect();
    const bRect = btn.getBoundingClientRect();
    setActivePos({ x: bRect.left - wRect.left, w: bRect.width });
    if (!ready) {
      requestAnimationFrame(() => setReady(true));
    }
  }, [activeId, ready]);

  useLayoutEffect(() => {
    syncActive();
  }, [syncActive, items]);

  useEffect(() => {
    window.addEventListener("resize", syncActive);
    return () => window.removeEventListener("resize", syncActive);
  }, [syncActive]);

  const handleHover = (id: string) => {
    const wrap = wrapRef.current;
    const btn = btnRefs.current[id];
    if (!wrap || !btn) return;
    const wRect = wrap.getBoundingClientRect();
    const bRect = btn.getBoundingClientRect();
    setHoverPos({ x: bRect.left - wRect.left, w: bRect.width, o: 1 });
  };

  return (
    <div
      ref={wrapRef}
      className={`tabs ${className}`.trim()}
      role="tablist"
      onMouseLeave={() => setHoverPos((s) => ({ ...s, o: 0 }))}
    >
      <span
        className="tabs-hover"
        style={{ transform: `translateX(${hoverPos.x}px)`, width: `${hoverPos.w}px`, opacity: hoverPos.o }}
        aria-hidden="true"
      />
      <span
        className="tabs-active"
        style={{
          transform: `translateX(${activePos.x}px)`,
          width: `${activePos.w}px`,
          transition: ready ? undefined : "none",
        }}
        aria-hidden="true"
      />
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={(el) => {
              btnRefs.current[item.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            className={`tab-button ${active ? "active" : ""}`}
            onMouseEnter={() => handleHover(item.id)}
            onClick={() => onChange(item.id)}
          >
            {item.label}
            {typeof item.count === "number" && (
              <span className="tabular muted text-xs" style={{ marginLeft: 6 }}>
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
