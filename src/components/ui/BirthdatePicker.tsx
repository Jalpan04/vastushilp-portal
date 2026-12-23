"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Calendar, X } from "lucide-react";
import { usePresence } from "@/lib/usePresence";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ROW_H = 40;
const MIN_YEAR = 1940;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function daysInMonth(year: number, monthIdx: number): number {
  return new Date(year, monthIdx + 1, 0).getDate();
}

function parseIsoDate(val: string, fallbackYear: number): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((val || "").trim());
  if (!m) return [fallbackYear, 5, 15];
  const y = Math.max(MIN_YEAR, Math.min(new Date().getFullYear(), Number(m[1])));
  const mo = Math.max(0, Math.min(11, Number(m[2]) - 1));
  const maxD = daysInMonth(y, mo);
  const d = Math.max(1, Math.min(maxD, Number(m[3])));
  return [y, mo, d];
}

function formatDisplay(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((iso || "").trim());
  if (!m) return "";
  const mo = MONTHS[Number(m[2]) - 1] || m[2];
  return `${m[3]} ${mo} ${m[1]}`;
}

function DateWheelColumn<T extends string | number>({
  items,
  selectedIndex,
  label,
  onSelectIndex,
}: {
  items: T[];
  selectedIndex: number;
  label: string;
  onSelectIndex: (idx: number) => void;
}) {
  const colRef = useRef<HTMLDivElement | null>(null);
  const initRef = useRef(false);

  const applyDepth = useCallback(() => {
    const col = colRef.current;
    if (!col) return;
    const center = col.scrollTop / ROW_H;
    const children = col.children;
    for (let i = 0; i < children.length; i++) {
      const btn = children[i] as HTMLElement;
      const d = Math.max(-3, Math.min(3, i - center));
      const abs = Math.abs(d);
      btn.style.opacity = (abs < 0.4 ? 1 : Math.max(0.16, 1 - abs * 0.3)).toFixed(2);
      btn.style.transform = `scale(${(1 - abs * 0.065).toFixed(3)})`;
    }
  }, []);

  useLayoutEffect(() => {
    const col = colRef.current;
    if (!col) return;
    const safeIdx = Math.max(0, Math.min(items.length - 1, selectedIndex));
    if (!initRef.current) {
      col.scrollTop = safeIdx * ROW_H;
      initRef.current = true;
    } else if (Math.abs(col.scrollTop - safeIdx * ROW_H) > ROW_H * 0.6) {
      col.scrollTop = safeIdx * ROW_H;
    }
    applyDepth();
  }, [items.length, selectedIndex, applyDepth]);

  const handleScroll = () => {
    const col = colRef.current;
    if (!col) return;
    applyDepth();
    const idx = Math.max(0, Math.min(items.length - 1, Math.round(col.scrollTop / ROW_H)));
    if (idx !== selectedIndex) {
      onSelectIndex(idx);
    }
  };

  return (
    <div
      ref={colRef}
      className="bdp-col"
      tabIndex={0}
      role="listbox"
      aria-label={label}
      onScroll={handleScroll}
    >
      {items.map((item, idx) => (
        <button
          key={String(item)}
          type="button"
          role="option"
          aria-selected={idx === selectedIndex}
          className={`bdp-item tabular ${idx === selectedIndex ? "active" : ""}`}
          onClick={() => {
            colRef.current?.scrollTo({ top: idx * ROW_H, behavior: "smooth" });
            onSelectIndex(idx);
          }}
        >
          {item}
        </button>
      ))}
    </div>
  );
}

export function BirthdatePicker({
  label = "Date of Birth",
  value,
  onChange,
  placeholder = "Select date of birth",
}: {
  label?: string;
  value: string;
  onChange: (iso: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const { mounted, closing } = usePresence(open, 180);

  const currentYear = new Date().getFullYear();
  const years = useMemo(
    () => Array.from({ length: currentYear - MIN_YEAR + 1 }, (_, i) => MIN_YEAR + i),
    [currentYear]
  );

  const [draftY, setDraftY] = useState(1998);
  const [draftM, setDraftM] = useState(5);
  const [draftD, setDraftD] = useState(15);

  useEffect(() => {
    if (!open) return;
    const [y, m, d] = parseIsoDate(value, Math.min(1998, currentYear));
    setDraftY(y);
    setDraftM(m);
    setDraftD(d);
  }, [open, value, currentYear]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  const maxDay = daysInMonth(draftY, draftM);
  const clampedDay = Math.min(draftD, maxDay);
  const days = useMemo(
    () => Array.from({ length: maxDay }, (_, i) => pad(i + 1)),
    [maxDay]
  );

  const yearIdx = Math.max(0, years.indexOf(draftY));
  const dayIdx = Math.max(0, Math.min(days.length - 1, clampedDay - 1));

  const handleSubmit = () => {
    onChange(`${draftY}-${pad(draftM + 1)}-${pad(clampedDay)}`);
    setOpen(false);
  };

  return (
    <div className="field">
      {label && <span className="field-label">{label}</span>}
      <button
        type="button"
        className="cal-trigger tabular"
        style={{ width: "100%", justifyContent: "space-between" }}
        onClick={() => setOpen(true)}
      >
        <span style={{ color: value ? "var(--ink)" : "var(--ink-secondary)" }}>
          {value ? formatDisplay(value) : placeholder}
        </span>
        <Calendar size={14} strokeWidth={1.65} className="muted" />
      </button>

      {mounted &&
        createPortal(
          <div
            className={`bdp-backdrop no-print ${closing ? "closing" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label="Set birthday"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div className={`bdp-dialog ${closing ? "closing" : ""}`}>
              <div className="bdp-header">
                <span className="bdp-title">Set Birthday</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon bdp-close"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                >
                  <X size={16} strokeWidth={1.65} />
                </button>
              </div>

              <div className="bdp-stage">
                <div className="bdp-band" aria-hidden="true" />
                <div className="bdp-wheels">
                  <DateWheelColumn
                    items={years}
                    selectedIndex={yearIdx}
                    label="Year"
                    onSelectIndex={(idx) => {
                      const nextY = years[idx];
                      setDraftY(nextY);
                      setDraftD((d) => Math.min(d, daysInMonth(nextY, draftM)));
                    }}
                  />
                  <DateWheelColumn
                    items={MONTHS}
                    selectedIndex={draftM}
                    label="Month"
                    onSelectIndex={(idx) => {
                      setDraftM(idx);
                      setDraftD((d) => Math.min(d, daysInMonth(draftY, idx)));
                    }}
                  />
                  <DateWheelColumn
                    items={days}
                    selectedIndex={dayIdx}
                    label="Day"
                    onSelectIndex={(idx) => setDraftD(idx + 1)}
                  />
                </div>
                <div className="bdp-fade bdp-fade-top" aria-hidden="true" />
                <div className="bdp-fade bdp-fade-bottom" aria-hidden="true" />
              </div>

              <div className="bdp-footer">
                <button type="button" className="btn btn-ink bdp-submit" onClick={handleSubmit}>
                  Submit
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
