"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Clock } from "lucide-react";
import { usePresence } from "@/lib/usePresence";

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINS = [0, 15, 30, 45];
const ROW_H = 40;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function parseTime(val: string): [number, number] {
  const m = /^(\d{1,2}):(\d{2})$/.exec(val.trim());
  if (!m) return [9, 30];
  const h = Math.max(0, Math.min(23, Number(m[1])));
  const rawMin = Number(m[2]);
  const nearestMin = MINS.reduce((best, cur) =>
    Math.abs(cur - rawMin) < Math.abs(best - rawMin) ? cur : best
  );
  return [h, nearestMin];
}

function WheelColumn({
  values,
  selected,
  label,
  onSelect,
  onConfirm,
}: {
  values: number[];
  selected: number;
  label: string;
  onSelect: (v: number) => void;
  onConfirm: () => void;
}) {
  const colRef = useRef<HTMLDivElement | null>(null);
  const initializedRef = useRef(false);

  const applyTilt = useCallback(() => {
    const col = colRef.current;
    if (!col) return;
    const center = col.scrollTop / ROW_H;
    const children = Array.from(col.children) as HTMLElement[];
    children.forEach((btn, idx) => {
      const d = Math.max(-2.5, Math.min(2.5, idx - center));
      btn.style.transform = `rotateX(${(-d * 24).toFixed(1)}deg) scale(${(1 - Math.abs(d) * 0.08).toFixed(3)})`;
      btn.style.opacity = String(Math.max(0.14, 1 - Math.abs(d) * 0.4).toFixed(2));
    });
  }, []);

  useLayoutEffect(() => {
    const col = colRef.current;
    if (!col) return;
    const idx = Math.max(0, values.indexOf(selected));
    if (!initializedRef.current) {
      col.scrollTop = idx * ROW_H;
      initializedRef.current = true;
    }
    applyTilt();
  }, [selected, values, applyTilt]);

  const handleScroll = () => {
    const col = colRef.current;
    if (!col) return;
    applyTilt();
    const idx = Math.max(0, Math.min(values.length - 1, Math.round(col.scrollTop / ROW_H)));
    if (values[idx] !== selected) {
      onSelect(values[idx]);
    }
  };

  return (
    <div
      ref={colRef}
      className="tw-col"
      tabIndex={0}
      aria-label={label}
      onScroll={handleScroll}
    >
      {values.map((v, idx) => (
        <button
          key={v}
          type="button"
          className="tw-item"
          onClick={() => {
            const col = colRef.current;
            if (!col) return;
            const curIdx = Math.round(col.scrollTop / ROW_H);
            if (curIdx !== idx) {
              col.scrollTo({ top: idx * ROW_H, behavior: "smooth" });
              onSelect(v);
            } else {
              onConfirm();
            }
          }}
        >
          {pad(v)}
        </button>
      ))}
    </div>
  );
}

export function TimeWheelPopover({
  anchorEl,
  open,
  onClose,
  label,
  value,
  onChange,
  invalid = false,
  allowAllDay = false,
}: {
  anchorEl: HTMLElement | null;
  open: boolean;
  onClose: () => void;
  label?: string;
  value: string;
  onChange: (val: string) => void;
  invalid?: boolean;
  allowAllDay?: boolean;
}) {
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean }>({ top: 0, left: 0, up: false });
  const { mounted, closing } = usePresence(open, 145);
  const popRef = useRef<HTMLDivElement | null>(null);
  const [hour, minute] = parseTime(value || "09:30");

  useEffect(() => {
    if (!open || !anchorEl) return;
    const syncPos = () => {
      const rect = anchorEl.getBoundingClientRect();
      const popH = allowAllDay ? 256 : 216;
      const spaceBelow = window.innerHeight - rect.bottom;
      const up = spaceBelow < popH && rect.top > popH;
      const left = Math.max(8, Math.min(rect.left + rect.width / 2 - 102, window.innerWidth - 212));
      setPos({
        top: up ? rect.top - 6 : rect.bottom + 6,
        left,
        up,
      });
    };
    syncPos();

    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!anchorEl.contains(t) && !popRef.current?.contains(t)) {
        onClose();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("scroll", syncPos, true);
    window.addEventListener("resize", syncPos);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", syncPos, true);
      window.removeEventListener("resize", syncPos);
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, anchorEl, allowAllDay, onClose]);

  const setHour = (h: number) => onChange(`${pad(h)}:${pad(minute)}`);
  const setMinute = (m: number) => onChange(`${pad(hour)}:${pad(m)}`);

  if (!mounted || !anchorEl) return null;

  return createPortal(
    <div
      ref={popRef}
      className={`tw-popover ${closing ? "closing" : ""}`}
      role="dialog"
      aria-label={label ? `${label} time wheel` : "Select time"}
      style={{
        position: "fixed",
        top: pos.top,
        left: pos.left,
        transform: pos.up ? "translateY(-100%)" : undefined,
        transformOrigin: pos.up ? "bottom center" : "top center",
      }}
    >
      {allowAllDay && (
        <button
          type="button"
          className={`tw-allday ${value === "" ? "active" : ""}`}
          onClick={() => {
            onChange("");
            onClose();
          }}
        >
          All Day
        </button>
      )}
      <div className="tw-wheels">
        <div className="tw-band" aria-hidden="true" />
        <WheelColumn
          values={HOURS}
          selected={hour}
          label="Hour"
          onSelect={setHour}
          onConfirm={() => {
            if (!invalid) onClose();
          }}
        />
        <span className="tw-colon" aria-hidden="true">:</span>
        <WheelColumn
          values={MINS}
          selected={minute}
          label="Minute"
          onSelect={setMinute}
          onConfirm={() => {
            if (!invalid) onClose();
          }}
        />
      </div>
    </div>,
    document.body
  );
}

export function TimeWheelPicker({
  label,
  value,
  onChange,
  subtitle,
  invalid = false,
  allowAllDay = false,
  variant = "field",
}: {
  label?: string;
  value: string;
  onChange: (val: string) => void;
  subtitle?: string;
  invalid?: boolean;
  allowAllDay?: boolean;
  variant?: "field" | "split" | "inline";
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean }>({ top: 0, left: 0, up: false });
  const { mounted, closing } = usePresence(open, 145);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);

  const [hour, minute] = parseTime(value || "09:30");

  useEffect(() => {
    if (!open) return;
    const syncPos = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const popH = allowAllDay ? 256 : 216;
      const spaceBelow = window.innerHeight - rect.bottom;
      const up = spaceBelow < popH && rect.top > popH;
      const left = Math.max(8, Math.min(rect.left + rect.width / 2 - 102, window.innerWidth - 212));
      setPos({
        top: up ? rect.top - 6 : rect.bottom + 6,
        left,
        up,
      });
    };
    syncPos();

    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!triggerRef.current?.contains(t) && !popRef.current?.contains(t)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("scroll", syncPos, true);
    window.addEventListener("resize", syncPos);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", syncPos, true);
      window.removeEventListener("resize", syncPos);
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, allowAllDay]);

  const setHour = (h: number) => onChange(`${pad(h)}:${pad(minute)}`);
  const setMinute = (m: number) => onChange(`${pad(hour)}:${pad(m)}`);

  const popover =
    mounted &&
    createPortal(
      <div
        ref={popRef}
        className={`tw-popover ${closing ? "closing" : ""}`}
        role="dialog"
        aria-label={label ? `${label} time wheel` : "Select time"}
        style={{
          position: "fixed",
          top: pos.top,
          left: pos.left,
          transform: pos.up ? "translateY(-100%)" : undefined,
          transformOrigin: pos.up ? "bottom center" : "top center",
        }}
      >
        {allowAllDay && (
          <button
            type="button"
            className={`tw-allday ${value === "" ? "active" : ""}`}
            onClick={() => {
              onChange("");
              setOpen(false);
            }}
          >
            All Day
          </button>
        )}
        <div className="tw-wheels">
          <div className="tw-band" aria-hidden="true" />
          <WheelColumn
            values={HOURS}
            selected={hour}
            label="Hour"
            onSelect={setHour}
            onConfirm={() => {
              if (!invalid) setOpen(false);
            }}
          />
          <span className="tw-colon" aria-hidden="true">:</span>
          <WheelColumn
            values={MINS}
            selected={minute}
            label="Minute"
            onSelect={setMinute}
            onConfirm={() => {
              if (!invalid) setOpen(false);
            }}
          />
        </div>
      </div>,
      document.body
    );

  if (variant === "inline") {
    return (
      <>
        <button
          ref={triggerRef}
          type="button"
          className={`tw-inline-btn tabular ${open ? "open" : ""} ${invalid ? "bad" : ""}`}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={label ? `${label} time` : "Time"}
        >
          {value || "--:--"}
        </button>
        {popover}
      </>
    );
  }

  if (variant === "split") {
    return (
      <div className={`tw-split-row ${open ? "open" : ""}`}>
        <div className="tw-split-date">
          {label && <small>{label}</small>}
          <span>{subtitle || "—"}</span>
        </div>
        <button
          ref={triggerRef}
          type="button"
          className={`tw-split-time tabular ${invalid ? "bad" : ""}`}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={label ? `${label} time` : "Time"}
        >
          {value || "--:--"}
        </button>
        {popover}
      </div>
    );
  }

  return (
    <div className="field" style={{ position: "relative" }}>
      {label && <span className="field-label">{label}</span>}
      <button
        ref={triggerRef}
        type="button"
        className={`cal-trigger tabular ${invalid ? "tw-bad" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className={value ? undefined : "muted"}>{value || "All Day"}</span>
        <Clock size={14} strokeWidth={1.65} className="muted" />
      </button>
      {popover}
    </div>
  );
}
