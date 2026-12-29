"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  addDaysIso,
  buildMonthCells,
  DAYS,
  formatReadableDate as formatReadable,
  MONTHS,
  parseIso,
  toIso,
} from "@/lib/calendar-utils";
import { usePresence } from "@/lib/usePresence";
import { TimeWheelPicker, TimeWheelPopover } from "@/components/ui/TimeWheelPicker";

export type LeaveDayDuration = "full" | "half";

export interface LeaveDayEntry {
  date: string; // YYYY-MM-DD
  duration: LeaveDayDuration;
}

function formatShortDdMmYy(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec((iso || "").trim());
  if (!m) return iso;
  return `${m[3]}-${m[2]}-${m[1].slice(2)}`;
}

export function LeaveDayPicker({
  selectedDays,
  onChange,
}: {
  selectedDays: LeaveDayEntry[];
  onChange: (days: LeaveDayEntry[]) => void;
}) {
  const firstDate = selectedDays[0]?.date || toIso(new Date());
  const initial = parseIso(firstDate);
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());
  const [slideDir, setSlideDir] = useState<"left" | "right" | "none">("none");
  const [slideKey, setSlideKey] = useState(0);
  const [popoverIso, setPopoverIso] = useState<string | null>(null);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const todayIso = toIso(new Date());
  const cells = buildMonthCells(viewYear, viewMonth);

  const dayMap = new Map<string, LeaveDayDuration>();
  for (const d of selectedDays) dayMap.set(d.date, d.duration);

  const totalDays = selectedDays.reduce((sum, d) => sum + (d.duration === "half" ? 0.5 : 1), 0);
  const totalLabel = Number.isInteger(totalDays) ? String(totalDays) : totalDays.toFixed(1);

  const sortedDays = [...selectedDays].sort((a, b) => a.date.localeCompare(b.date));

  useEffect(() => {
    if (!popoverIso) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (popoverRef.current?.contains(target)) return;
      if (target?.closest(".cal-cell")) return;
      setPopoverIso(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setPopoverIso(null);
      }
    };
    const onScroll = (e: Event) => {
      if (popoverRef.current?.contains(e.target as Node)) return;
      setPopoverIso(null);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, [popoverIso]);

  const shiftMonth = (delta: number) => {
    setPopoverIso(null);
    setSlideDir(delta > 0 ? "left" : "right");
    setSlideKey((k) => k + 1);
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const setDayDuration = (iso: string, duration: LeaveDayDuration) => {
    const next = sortedDays.some((d) => d.date === iso)
      ? sortedDays.map((d) => (d.date === iso ? { ...d, duration } : d))
      : [...sortedDays, { date: iso, duration }].sort((a, b) => a.date.localeCompare(b.date));
    onChange(next);
  };

  const removeDay = (iso: string) => {
    onChange(sortedDays.filter((d) => d.date !== iso));
    if (popoverIso === iso) setPopoverIso(null);
  };

  const openPopoverFor = (iso: string, el: HTMLButtonElement) => {
    const r = el.getBoundingClientRect();
    const popW = 166;
    const left = Math.max(8, Math.min(window.innerWidth - popW - 8, r.left + r.width / 2 - popW / 2));
    const top = r.bottom + 6 + 72 > window.innerHeight ? Math.max(8, r.top - 74) : r.bottom + 6;
    setPopoverPos({ top, left });
    setPopoverIso(iso);
  };

  const handleDayClick = (iso: string, el: HTMLButtonElement) => {
    if (!dayMap.has(iso)) {
      setDayDuration(iso, "full");
    }
    openPopoverFor(iso, el);
  };

  const activeDuration = popoverIso ? dayMap.get(popoverIso) ?? "full" : "full";

  return (
    <div className="cal-range-layout">
      <div className="cal-box">
        <div className="cal-nav" style={{ borderTop: "none", paddingTop: 0 }}>
          <button type="button" className="cal-nav-btn prev" onClick={() => shiftMonth(-1)} aria-label="Previous month">
            <ChevronLeft size={16} strokeWidth={1.65} />
          </button>
          <div className="cal-month-label">
            {MONTHS[viewMonth]} <span className="tabular">{viewYear}</span>
          </div>
          <button type="button" className="cal-nav-btn next" onClick={() => shiftMonth(1)} aria-label="Next month">
            <ChevronRight size={16} strokeWidth={1.65} />
          </button>
        </div>

        <div className="cal-weekdays">
          {DAYS.map((d) => (
            <span key={d} className="cal-weekday">{d}</span>
          ))}
        </div>

        <div
          key={slideKey}
          className={`cal-grid ${slideDir === "left" ? "slide-left" : slideDir === "right" ? "slide-right" : ""}`}
        >
          {cells.map((c) => {
            const dur = dayMap.get(c.iso);
            const isToday = c.iso === todayIso;
            return (
              <button
                key={c.iso}
                type="button"
                aria-pressed={Boolean(dur)}
                className={[
                  "cal-cell",
                  c.outside ? "outside" : "",
                  dur === "full" ? "edge" : "",
                  dur === "half" ? "half" : "",
                  isToday ? "today" : "",
                ].join(" ")}
                onClick={(e) => handleDayClick(c.iso, e.currentTarget)}
              >
                {c.day}
              </button>
            );
          })}
        </div>
      </div>

      <div className="cal-range-meta" style={{ justifyContent: "space-between" }}>
        <div className="stack-xs" style={{ minHeight: 0, flex: 1 }}>
          <span className="section-label">Selected Days</span>
          {sortedDays.length === 0 ? (
            <div className="muted text-xs" style={{ paddingTop: 6 }}>
              Click any date on the calendar to add a full or half day.
            </div>
          ) : (
            <div className="leave-day-list">
              {sortedDays.map((d) => (
                <div key={d.date} className="leave-day-row">
                  <span className="tabular" style={{ fontSize: "0.8125rem", whiteSpace: "nowrap" }}>
                    {formatShortDdMmYy(d.date)}
                  </span>
                  <div className="row" style={{ gap: 6, flexShrink: 0 }}>
                    <div className="leave-day-toggle" role="group" aria-label={`Duration for ${formatShortDdMmYy(d.date)}`}>
                      <button
                        type="button"
                        className={d.duration === "full" ? "active" : ""}
                        onClick={() => setDayDuration(d.date, "full")}
                      >
                        Full
                      </button>
                      <button
                        type="button"
                        className={d.duration === "half" ? "active" : ""}
                        onClick={() => setDayDuration(d.date, "half")}
                      >
                        Half
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      style={{ width: 22, height: 22, padding: 0 }}
                      onClick={() => removeDay(d.date)}
                      aria-label={`Remove ${formatShortDdMmYy(d.date)}`}
                    >
                      <X size={12} strokeWidth={1.65} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ borderTop: "1px solid var(--hairline)", paddingTop: 12 }}>
          <span className="section-label">Duration</span>
          <div className="tabular" style={{ fontSize: "1.6rem", fontWeight: 400, letterSpacing: "-0.02em", marginTop: 2 }}>
            {totalLabel} <span className="muted" style={{ fontSize: "0.875rem" }}>day{totalDays === 1 ? "" : "s"}</span>
          </div>
        </div>
      </div>

      {popoverIso &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            className="cal-day-popover no-print"
            style={{ top: popoverPos.top, left: popoverPos.left }}
            role="dialog"
            aria-label={`Select leave duration for ${formatShortDdMmYy(popoverIso)}`}
          >
            <div className="row-between" style={{ marginBottom: 6 }}>
              <span className="tabular text-xs" style={{ fontWeight: 500 }}>
                {formatShortDdMmYy(popoverIso)}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                style={{ width: 18, height: 18, padding: 0 }}
                onClick={() => removeDay(popoverIso)}
                aria-label="Remove date"
              >
                <X size={11} strokeWidth={1.8} />
              </button>
            </div>
            <div className="leave-day-toggle full-width">
              <button
                type="button"
                className={activeDuration === "full" ? "active" : ""}
                onClick={() => {
                  setDayDuration(popoverIso, "full");
                  setPopoverIso(null);
                }}
              >
                Full
              </button>
              <button
                type="button"
                className={activeDuration === "half" ? "active" : ""}
                onClick={() => {
                  setDayDuration(popoverIso, "half");
                  setPopoverIso(null);
                }}
              >
                Half
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export function DateRangePicker({
  startDate,
  endDate,
  onChange,
  startTime,
  endTime,
  onStartTimeChange,
  onEndTimeChange,
}: {
  startDate: string;
  endDate: string;
  onChange: (start: string, end: string) => void;
  startTime?: string;
  endTime?: string;
  onStartTimeChange?: (val: string) => void;
  onEndTimeChange?: (val: string) => void;
}) {
  const initial = parseIso(startDate || toIso(new Date()));
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());
  const [slideDir, setSlideDir] = useState<"left" | "right" | "none">("none");
  const [slideKey, setSlideKey] = useState(0);
  const [pickingEnd, setPickingEnd] = useState(false);
  const [hoverIso, setHoverIso] = useState<string | null>(null);
  const [wheelSlot, setWheelSlot] = useState<"start" | "end" | null>(null);
  const [wheelAnchor, setWheelAnchor] = useState<HTMLElement | null>(null);

  const todayIso = toIso(new Date());
  const cells = buildMonthCells(viewYear, viewMonth);

  const shiftMonth = (delta: number) => {
    setSlideDir(delta > 0 ? "left" : "right");
    setSlideKey((k) => k + 1);
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const previewStart =
    pickingEnd && hoverIso
      ? hoverIso < startDate
        ? hoverIso
        : startDate
      : startDate;
  const previewEnd =
    pickingEnd && hoverIso
      ? hoverIso < startDate
        ? startDate
        : hoverIso
      : endDate;

  const days = (() => {
    const s = parseIso(previewStart).getTime();
    const e = parseIso(previewEnd).getTime();
    if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 0;
    return Math.round((e - s) / 86400000) + 1;
  })();

  const handleDayClick = (iso: string, cellEl: HTMLButtonElement) => {
    const hasTimes = Boolean(onStartTimeChange && onEndTimeChange);
    if (!pickingEnd) {
      onChange(iso, iso);
      setPickingEnd(true);
      if (hasTimes) {
        setWheelAnchor(cellEl);
        setWheelSlot("start");
      }
    } else {
      if (iso < startDate) {
        onChange(iso, startDate);
        if (hasTimes) {
          setWheelAnchor(cellEl);
          setWheelSlot("start");
        }
      } else {
        onChange(startDate, iso);
        if (hasTimes) {
          setWheelAnchor(cellEl);
          setWheelSlot("end");
        }
      }
      setPickingEnd(false);
      setHoverIso(null);
    }
  };

  const applyPreset = (numDays: number) => {
    const base = startDate || todayIso;
    const end = addDaysIso(base, numDays - 1);
    onChange(base, end);
    setPickingEnd(false);
    setHoverIso(null);
    const d = parseIso(base);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  return (
    <div className="cal-range-layout">
      <div className="cal-box">
        <div className="cal-nav" style={{ borderTop: "none", paddingTop: 0 }}>
          <button type="button" className="cal-nav-btn prev" onClick={() => shiftMonth(-1)} aria-label="Previous month">
            <ChevronLeft size={16} strokeWidth={1.65} />
          </button>
          <div className="cal-month-label">
            {MONTHS[viewMonth]} <span className="tabular">{viewYear}</span>
          </div>
          <button type="button" className="cal-nav-btn next" onClick={() => shiftMonth(1)} aria-label="Next month">
            <ChevronRight size={16} strokeWidth={1.65} />
          </button>
        </div>

        <div className="cal-weekdays">
          {DAYS.map((d) => (
            <span key={d} className="cal-weekday">{d}</span>
          ))}
        </div>

        <div
          key={slideKey}
          className={`cal-grid ${slideDir === "left" ? "slide-left" : slideDir === "right" ? "slide-right" : ""}`}
          onMouseLeave={() => setHoverIso(null)}
        >
          {cells.map((c) => {
            const isStart = c.iso === previewStart;
            const isEnd = c.iso === previewEnd;
            const isBetween = c.iso > previewStart && c.iso < previewEnd;
            const isToday = c.iso === todayIso;
            return (
              <button
                key={c.iso}
                type="button"
                className={[
                  "cal-cell",
                  c.outside ? "outside" : "",
                  isBetween ? "in-range" : "",
                  isStart || isEnd ? "edge" : "",
                  isToday ? "today" : "",
                ].join(" ")}
                onClick={(e) => handleDayClick(c.iso, e.currentTarget)}
                onMouseEnter={() => {
                  if (pickingEnd) setHoverIso(c.iso);
                }}
              >
                {c.day}
              </button>
            );
          })}
        </div>
      </div>

      <div className="cal-range-meta">
        <div className="stack-xs">
          <span className="section-label">Selected Range</span>
          <div className="cal-range-dates tabular">
            <div className={`cal-range-row ${!pickingEnd ? "active" : ""}`}>
              <span className="muted text-xs">FROM</span>
              <span style={{ whiteSpace: "nowrap" }}>{formatReadable(previewStart)}</span>
            </div>
            <div className={`cal-range-row ${pickingEnd ? "active" : ""}`}>
              <span className="muted text-xs">TO</span>
              <span style={{ whiteSpace: "nowrap" }}>{formatReadable(previewEnd)}</span>
            </div>
          </div>
        </div>

        {onStartTimeChange && onEndTimeChange ? (
          <div className="stack-xs" style={{ borderTop: "1px solid var(--hairline)", paddingTop: 12 }}>
            <span className="section-label">Time</span>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <div className="tw-side-cell">
                <span className="muted" style={{ fontSize: "0.68rem", letterSpacing: "0.06em" }}>LEAVING</span>
                <TimeWheelPicker
                  variant="inline"
                  label="Leaving"
                  value={startTime || "09:30"}
                  onChange={onStartTimeChange}
                />
              </div>
              <div className="tw-side-cell">
                <span className="muted" style={{ fontSize: "0.68rem", letterSpacing: "0.06em" }}>RESUMING</span>
                <TimeWheelPicker
                  variant="inline"
                  label="Resuming"
                  value={endTime || "09:30"}
                  onChange={onEndTimeChange}
                  invalid={previewStart === previewEnd && (endTime || "09:30") <= (startTime || "09:30")}
                />
              </div>
            </div>
          </div>
        ) : (
          <span className="muted text-xs" style={{ borderTop: "1px solid var(--hairline)", paddingTop: 12 }}>
            {pickingEnd ? "Click an end date on the calendar." : "Click any start date to begin a range."}
          </span>
        )}

        <div style={{ borderTop: "1px solid var(--hairline)", paddingTop: 12 }}>
          <span className="section-label">Duration</span>
          <div className="tabular" style={{ fontSize: "1.6rem", fontWeight: 400, letterSpacing: "-0.02em", marginTop: 2 }}>
            {days} <span className="muted" style={{ fontSize: "0.875rem" }}>day{days === 1 ? "" : "s"}</span>
          </div>
        </div>
      </div>

      {wheelSlot && onStartTimeChange && onEndTimeChange && (
        <TimeWheelPopover
          anchorEl={wheelAnchor}
          open={wheelSlot !== null}
          onClose={() => setWheelSlot(null)}
          label={wheelSlot === "start" ? "Leaving" : "Resuming"}
          value={wheelSlot === "start" ? startTime || "09:30" : endTime || "09:30"}
          onChange={wheelSlot === "start" ? onStartTimeChange : onEndTimeChange}
          invalid={
            wheelSlot === "end" &&
            previewStart === previewEnd &&
            (endTime || "09:30") <= (startTime || "09:30")
          }
        />
      )}
    </div>
  );
}

export function DatePicker({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (iso: string) => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const { mounted, closing } = usePresence(open, 145);
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean }>({ top: 0, left: 0, up: false });
  const initial = parseIso(value || toIso(new Date()));
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());
  const [slideDir, setSlideDir] = useState<"left" | "right" | "none">("none");
  const [slideKey, setSlideKey] = useState(0);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const todayIso = toIso(new Date());
  const cells = buildMonthCells(viewYear, viewMonth);

  useEffect(() => {
    if (!open) return;
    const syncPos = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const spaceBelow = window.innerHeight - rect.bottom;
      const up = spaceBelow < 310 && rect.top > 310;
      const left = Math.min(rect.left, window.innerWidth - 304);
      setPos({
        top: up ? rect.top - 4 : rect.bottom + 4,
        left: Math.max(8, left),
        up,
      });
    };
    syncPos();

    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!triggerRef.current?.contains(t) && !popoverRef.current?.contains(t)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("scroll", syncPos, true);
    window.addEventListener("resize", syncPos);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("scroll", syncPos, true);
      window.removeEventListener("resize", syncPos);
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  const shiftMonth = (delta: number) => {
    setSlideDir(delta > 0 ? "left" : "right");
    setSlideKey((k) => k + 1);
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return (
    <div className="field" style={{ position: "relative" }}>
      {label && <span className="field-label">{label}</span>}
      <button
        ref={triggerRef}
        type="button"
        className="cal-trigger tabular"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span>{value ? formatReadable(value) : "Select date"}</span>
        <Calendar size={14} strokeWidth={1.65} className="muted" />
      </button>

      {mounted &&
        createPortal(
          <div
            ref={popoverRef}
            className={`cal-popover ${closing ? "closing" : ""}`}
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              transform: pos.up ? "translateY(-100%)" : undefined,
              transformOrigin: pos.up ? "bottom left" : "top left",
            }}
          >
            <div className="cal-nav" style={{ borderTop: "none", paddingTop: 0 }}>
              <button type="button" className="cal-nav-btn prev" onClick={() => shiftMonth(-1)} aria-label="Previous month">
                <ChevronLeft size={16} strokeWidth={1.65} />
              </button>
              <div className="cal-month-label">
                {MONTHS[viewMonth]} <span className="tabular">{viewYear}</span>
              </div>
              <button type="button" className="cal-nav-btn next" onClick={() => shiftMonth(1)} aria-label="Next month">
                <ChevronRight size={16} strokeWidth={1.65} />
              </button>
            </div>

            <div className="cal-weekdays">
              {DAYS.map((d) => (
                <span key={d} className="cal-weekday">{d}</span>
              ))}
            </div>

            <div
              key={slideKey}
              className={`cal-grid ${slideDir === "left" ? "slide-left" : slideDir === "right" ? "slide-right" : ""}`}
            >
              {cells.map((c) => (
                <button
                  key={c.iso}
                  type="button"
                  className={[
                    "cal-cell",
                    c.outside ? "outside" : "",
                    c.iso === value ? "edge" : "",
                    c.iso === todayIso ? "today" : "",
                  ].join(" ")}
                  onClick={() => {
                    onChange(c.iso);
                    setOpen(false);
                  }}
                >
                  {c.day}
                </button>
              ))}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
