"use client";

import React, { useState } from "react";

interface TimeRangePickerProps {
  startTime: string;
  endTime: string;
  onChange: (start: string, end: string) => void;
}

const SLOTS = Array.from({ length: 23 }, (_, i) => {
  const mins = 9 * 60 + i * 30;
  const hh = String(Math.floor(mins / 60)).padStart(2, "0");
  const mm = String(mins % 60).padStart(2, "0");
  return { value: `${hh}:${mm}`, mins };
});

const DURATIONS = [
  { label: "30m", mins: 30 },
  { label: "1h", mins: 60 },
  { label: "1.5h", mins: 90 },
  { label: "2h", mins: 120 },
  { label: "3h", mins: 180 },
];

function toMins(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (Number.isFinite(h) ? h : 9) * 60 + (Number.isFinite(m) ? m : 0);
}

function fromMins(total: number): string {
  const clamped = Math.min(20 * 60, Math.max(9 * 60, total));
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function TimeRangePicker({ startTime, endTime, onChange }: TimeRangePickerProps) {
  const [picking, setPicking] = useState<"start" | "end">("start");
  const startM = toMins(startTime);
  const endM = toMins(endTime);
  const diffM = Math.max(30, endM - startM);

  const durationLabel =
    diffM < 60
      ? `${diffM}m`
      : diffM % 60 === 0
      ? `${diffM / 60}h`
      : `${(diffM / 60).toFixed(1)}h`;

  const applyDuration = (mins: number) => {
    const nextEnd = Math.min(20 * 60, startM + mins);
    onChange(startTime, fromMins(Math.max(startM + 30, nextEnd)));
  };

  const handleSlotClick = (slot: { value: string; mins: number }) => {
    if (picking === "start") {
      const nextEnd = Math.min(20 * 60, slot.mins + diffM);
      onChange(slot.value, fromMins(Math.max(slot.mins + 30, nextEnd)));
      setPicking("end");
    } else {
      if (slot.mins <= startM) {
        onChange(slot.value, fromMins(Math.min(20 * 60, slot.mins + 60)));
      } else {
        onChange(startTime, slot.value);
      }
      setPicking("start");
    }
  };

  return (
    <div className="time-picker">
      <div className="time-picker-head">
        <div className="row" style={{ gap: 8 }}>
          <button
            type="button"
            className={`time-pill ${picking === "start" ? "active" : ""}`}
            onClick={() => setPicking("start")}
          >
            <span className="muted" style={{ fontSize: "0.68rem", marginRight: 4 }}>START</span>
            <span className="tabular">{startTime}</span>
          </button>
          <span className="muted">→</span>
          <button
            type="button"
            className={`time-pill ${picking === "end" ? "active" : ""}`}
            onClick={() => setPicking("end")}
          >
            <span className="muted" style={{ fontSize: "0.68rem", marginRight: 4 }}>END</span>
            <span className="tabular">{endTime}</span>
          </button>
        </div>
        <span className="tabular text-xs" style={{ color: "var(--accent)", fontWeight: 500 }}>
          {durationLabel}
        </span>
      </div>

      <div className="time-durations">
        {DURATIONS.map((d) => (
          <button
            key={d.mins}
            type="button"
            className={`filter-chip ${diffM === d.mins ? "active" : ""}`}
            style={{ padding: "3px 9px", fontSize: "0.74rem" }}
            onClick={() => applyDuration(d.mins)}
          >
            {d.label}
          </button>
        ))}
      </div>

      <div className="time-grid" role="grid" aria-label="Time slots">
        {SLOTS.map((slot) => {
          const isEdge = slot.mins === startM || slot.mins === endM;
          const isBetween = slot.mins > startM && slot.mins < endM;
          return (
            <button
              key={slot.value}
              type="button"
              className={`time-cell ${isEdge ? "edge" : isBetween ? "between" : ""}`}
              onClick={() => handleSlotClick(slot)}
            >
              {slot.value}
            </button>
          );
        })}
      </div>
    </div>
  );
}
