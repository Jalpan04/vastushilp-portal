"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { toIso } from "@/lib/calendar-utils";

interface WeekStripProps {
  weekStart: Date;
  selectedDate: string;
  onSelect: (isoDate: string) => void;
}

const DAY_NAMES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

export const toIsoDay = toIso;

export function getMonday(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

export function WeekStrip({ weekStart, selectedDate, onSelect }: WeekStripProps) {
  const stripRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);
  const [indicator, setIndicator] = useState<{ x: number; w: number; show: boolean }>({
    x: 0,
    w: 0,
    show: false,
  });

  const days = Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i);
    return {
      iso: toIsoDay(dt),
      name: DAY_NAMES[dt.getDay()],
      num: String(dt.getDate()).padStart(2, "0"),
    };
  });

  const sync = useCallback(() => {
    const idx = days.findIndex((d) => d.iso === selectedDate);
    if (idx === -1 || !stripRef.current) {
      setIndicator((p) => ({ ...p, show: false }));
      return;
    }
    const w = stripRef.current.clientWidth / 7;
    setIndicator({ x: idx * w, w, show: true });
    if (!ready) {
      requestAnimationFrame(() => setReady(true));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, weekStart.getTime(), ready]);

  useLayoutEffect(() => {
    sync();
  }, [sync]);

  useEffect(() => {
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [sync]);

  return (
    <div ref={stripRef} className="week-strip" role="listbox" aria-label="Week selector">
      {indicator.show && (
        <span
          className="week-indicator"
          style={{
            transform: `translateX(${indicator.x}px)`,
            width: `${indicator.w}px`,
            transition: ready ? undefined : "none",
          }}
          aria-hidden="true"
        />
      )}
      {days.map((d) => {
        const active = d.iso === selectedDate;
        return (
          <button
            key={d.iso}
            type="button"
            role="option"
            aria-selected={active}
            className={`week-day ${active ? "active" : ""}`}
            onClick={() => onSelect(d.iso)}
          >
            <span className="day-label">{d.name}</span>
            <span className="day-number">{d.num}</span>
          </button>
        );
      })}
    </div>
  );
}
