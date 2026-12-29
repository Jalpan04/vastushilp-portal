"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { usePresence } from "@/lib/usePresence";

const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr",
  "May", "Jun", "Jul", "Aug",
  "Sep", "Oct", "Nov", "Dec",
];

const MONTH_LONG = [
  "January", "February", "March", "April",
  "May", "June", "July", "August",
  "September", "October", "November", "December",
];

function parseMonth(value: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec((value || "").trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  if (!Number.isFinite(year) || month < 0 || month > 11) return null;
  return { year, month };
}

export function MonthPicker({
  value,
  onChange,
  label,
  placeholder = "Select month",
}: {
  value: string;
  onChange: (ym: string) => void;
  label?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const { mounted, closing } = usePresence(open, 145);
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean }>({ top: 0, left: 0, up: false });
  const parsed = parseMonth(value);
  const now = new Date();
  const [viewYear, setViewYear] = useState(parsed?.year ?? now.getFullYear());
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      const p = parseMonth(value);
      setViewYear(p?.year ?? new Date().getFullYear());
    }
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const syncPos = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const spaceBelow = window.innerHeight - rect.bottom;
      const up = spaceBelow < 245 && rect.top > 245;
      const left = Math.min(rect.left, window.innerWidth - 268);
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

  const selectMonth = (monthIdx: number) => {
    const mm = String(monthIdx + 1).padStart(2, "0");
    onChange(`${viewYear}-${mm}`);
    setOpen(false);
  };

  const displayLabel = parsed ? `${MONTH_LONG[parsed.month]} ${parsed.year}` : placeholder;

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
        <span className={parsed ? undefined : "muted"}>{displayLabel}</span>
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
              width: 260,
              transform: pos.up ? "translateY(-100%)" : undefined,
              transformOrigin: pos.up ? "bottom left" : "top left",
            }}
          >
            <div className="cal-nav" style={{ borderTop: "none", paddingTop: 0 }}>
              <button
                type="button"
                className="cal-nav-btn prev"
                onClick={() => setViewYear((y) => y - 1)}
                aria-label="Previous year"
              >
                <ChevronLeft size={16} strokeWidth={1.65} />
              </button>
              <div className="cal-month-label tabular">{viewYear}</div>
              <button
                type="button"
                className="cal-nav-btn next"
                onClick={() => setViewYear((y) => y + 1)}
                aria-label="Next year"
              >
                <ChevronRight size={16} strokeWidth={1.65} />
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, 1fr)",
                gap: 4,
                marginTop: 8,
              }}
            >
              {MONTH_SHORT.map((labelShort, idx) => {
                const isSelected = parsed?.year === viewYear && parsed?.month === idx;
                const isCurrent = now.getFullYear() === viewYear && now.getMonth() === idx;
                return (
                  <button
                    key={labelShort}
                    type="button"
                    onClick={() => selectMonth(idx)}
                    className="tabular"
                    style={{
                      height: 34,
                      border: isSelected
                        ? "1px solid var(--ink)"
                        : isCurrent
                        ? "1px solid var(--ink-secondary)"
                        : "1px solid transparent",
                      background: isSelected ? "var(--ink)" : "transparent",
                      color: isSelected ? "var(--bg)" : "var(--ink)",
                      fontSize: "0.8rem",
                      fontWeight: isSelected ? 500 : 400,
                      cursor: "pointer",
                      transition: "background 140ms var(--ease-expo), border-color 140ms var(--ease-expo)",
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) e.currentTarget.style.background = "var(--surface)";
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) e.currentTarget.style.background = "transparent";
                    }}
                  >
                    {labelShort}
                  </button>
                );
              })}
            </div>

            <div
              className="row-between"
              style={{
                marginTop: 10,
                paddingTop: 8,
                borderTop: "1px solid var(--hairline)",
              }}
            >
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: "2px 6px", fontSize: "0.74rem" }}
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                Clear
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: "2px 6px", fontSize: "0.74rem" }}
                onClick={() => {
                  const mm = String(now.getMonth() + 1).padStart(2, "0");
                  onChange(`${now.getFullYear()}-${mm}`);
                  setOpen(false);
                }}
              >
                This month
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
