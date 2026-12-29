"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Lock, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { canPostPublicCalendar } from "@/lib/roles";
import { useToast } from "@/components/providers/ToastProvider";
import { Tabs } from "@/components/ui/Tabs";
import { Modal } from "@/components/ui/Modal";
import { DatePicker } from "@/components/ui/DatePicker";
import { TimeWheelPicker } from "@/components/ui/TimeWheelPicker";
import { FloodButton } from "@/components/ui/Button";
import { AutoGrowTextarea, Radio, Select } from "@/components/ui/Inputs";

type EventColor = "black" | "white" | "red" | "green";

interface StudioEvent {
  id: number;
  title: string;
  event_date: string;
  event_time: string;
  category: string;
  color?: EventColor;
  visibility?: "public" | "private";
  notes: string;
  created_by: number | null;
}

interface UserBooking {
  id: number;
  title: string;
  start_at: string;
  end_at: string;
  room_name: string;
}

const COLOR_OPTIONS: Array<{ id: EventColor; label: string; bg: string; fg: string; border: string }> = [
  { id: "black", label: "Black", bg: "#000000", fg: "#ffffff", border: "#000000" },
  { id: "white", label: "White", bg: "#ffffff", fg: "#000000", border: "#000000" },
  { id: "red", label: "Terracotta", bg: "#a8424d", fg: "#ffffff", border: "#a8424d" },
  { id: "green", label: "Sage", bg: "#166534", fg: "#ffffff", border: "#166534" },
];

function getColorSpec(c?: string) {
  return COLOR_OPTIONS.find((o) => o.id === c) || COLOR_OPTIONS[0];
}

const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function parseIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

function buildMonthCells(year: number, month: number) {
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevDays = new Date(year, month, 0).getDate();
  const cells: Array<{ iso: string; day: number; outside: boolean }> = [];

  for (let i = startOffset - 1; i >= 0; i--) {
    const d = new Date(year, month - 1, prevDays - i);
    cells.push({ iso: toIso(d), day: d.getDate(), outside: true });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month, day);
    cells.push({ iso: toIso(d), day, outside: false });
  }
  const rem = cells.length % 7;
  if (rem > 0) {
    for (let i = 1; i <= 7 - rem; i++) {
      const d = new Date(year, month + 1, i);
      cells.push({ iso: toIso(d), day: d.getDate(), outside: true });
    }
  }
  return cells;
}

export function StudioCalendar() {
  const { user, role } = useAuth();
  const { toast } = useToast();

  const todayIso = toIso(new Date());
  const [view, setView] = useState("monthly");
  const [selectedIso, setSelectedIso] = useState(todayIso);
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [slideDir, setSlideDir] = useState<"left" | "right" | "none">("none");
  const [slideKey, setSlideKey] = useState(0);

  const [events, setEvents] = useState<StudioEvent[]>([]);
  const [bookings, setBookings] = useState<UserBooking[]>([]);

  const canPublic = canPostPublicCalendar(role);
  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [evDate, setEvDate] = useState(todayIso);
  const [evTime, setEvTime] = useState("");
  const [evCategory, setEvCategory] = useState("Studio Event");
  const [evColor, setEvColor] = useState<EventColor>("black");
  const [evVisibility, setEvVisibility] = useState<"public" | "private">("private");
  const [evNotes, setEvNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const monthKey = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;

  const loadMonth = useCallback(async () => {
    const res = await fetch(`/api/calendar?month=${monthKey}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { events?: StudioEvent[]; bookings?: UserBooking[] };
      setEvents(data.events || []);
      setBookings(data.bookings || []);
    }
  }, [monthKey]);

  useEffect(() => {
    void loadMonth();
  }, [loadMonth, role]);

  const shiftMonth = (delta: number) => {
    setSlideDir(delta > 0 ? "left" : "right");
    setSlideKey((k) => k + 1);
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const shiftDay = (delta: number) => {
    const d = parseIso(selectedIso);
    d.setDate(d.getDate() + delta);
    const nextIso = toIso(d);
    setSelectedIso(nextIso);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const openAddFor = (iso: string) => {
    setEvDate(iso);
    setTitle("");
    setEvTime("");
    setEvCategory("Studio Event");
    setEvColor("black");
    setEvVisibility(canPublic ? "public" : "private");
    setEvNotes("");
    setAddOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    const visibility = canPublic ? evVisibility : "private";
    try {
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          event_date: evDate,
          event_time: evTime.trim(),
          category: evCategory,
          color: evColor,
          visibility,
          notes: evNotes.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast(data.error || "Could not add event");
        return;
      }
      setAddOpen(false);
      setSelectedIso(evDate);
      const d = parseIso(evDate);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
      toast(visibility === "private" ? "Added private note" : "Added public studio event");
      void loadMonth();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ev: StudioEvent) => {
    const res = await fetch(`/api/calendar/${ev.id}`, { method: "DELETE" });
    if (res.ok) {
      void loadMonth();
      toast(`Removed "${ev.title}"`, {
        onUndo: () => {
          void fetch("/api/calendar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: ev.title,
              event_date: ev.event_date,
              event_time: ev.event_time,
              category: ev.category,
              color: ev.color || "black",
              visibility: ev.visibility || "private",
              notes: ev.notes,
            }),
          }).then(() => void loadMonth());
        },
      });
    }
  };

  const cells = buildMonthCells(viewYear, viewMonth);
  const selectedEvents = events.filter((e) => e.event_date === selectedIso);
  const selectedBookings = bookings.filter((b) => b.start_at.slice(0, 10) === selectedIso);

  const selectedReadable = parseIso(selectedIso).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="stack-sm">
      <div className="row-between">
        <div className="row" style={{ gap: 16 }}>
          <span className="section-label">Calendar</span>
          <Tabs
            items={[
              { id: "monthly", label: "Monthly" },
              { id: "daily", label: "Daily" },
              ...(user ? [{ id: "private", label: "Private" }] : []),
            ]}
            activeId={view}
            onChange={setView}
          />
        </div>
        {user && (
          <button
            type="button"
            className="btn btn-hairline btn-sm"
            style={{ background: "var(--bg)" }}
            onClick={() => openAddFor(selectedIso)}
          >
            <Plus size={14} strokeWidth={1.65} /> {canPublic ? "Add Event" : "Add Note"}
          </button>
        )}
      </div>

      <div key={view} className="tab-panel-enter">
      {view === "monthly" ? (
        <div className="studio-cal-split studio-cal-fixed-h">
          <div className="studio-cal-month">
            <div className="cal-nav" style={{ borderTop: "none", padding: "10px 14px", borderBottom: "1px solid var(--hairline)" }}>
              <button type="button" className="cal-nav-btn prev" onClick={() => shiftMonth(-1)} aria-label="Previous month">
                <ChevronLeft size={16} strokeWidth={1.65} />
              </button>
              <div className="cal-month-label" style={{ fontSize: "0.92rem" }}>
                {MONTHS[viewMonth]} <span className="tabular">{viewYear}</span>
              </div>
              <button type="button" className="cal-nav-btn next" onClick={() => shiftMonth(1)} aria-label="Next month">
                <ChevronRight size={16} strokeWidth={1.65} />
              </button>
            </div>

            <div className="cal-weekdays" style={{ borderBottom: "1px solid var(--hairline)", background: "var(--surface)" }}>
              {DAYS.map((d) => (
                <span key={d} className="cal-weekday" style={{ padding: "5px 0" }}>{d}</span>
              ))}
            </div>

            <div
              key={slideKey}
              className={`studio-cal-grid ${slideDir === "left" ? "slide-left" : slideDir === "right" ? "slide-right" : ""}`}
            >
              {cells.map((c) => {
                const dayEvents = events.filter((e) => e.event_date === c.iso);
                const dayBookings = bookings.filter((b) => b.start_at.slice(0, 10) === c.iso);
                const total = dayEvents.length + dayBookings.length;
                const isSelected = c.iso === selectedIso;
                const isToday = c.iso === todayIso;
                return (
                  <button
                    key={c.iso}
                    type="button"
                    onClick={() => setSelectedIso(c.iso)}
                    onDoubleClick={() => {
                      setSelectedIso(c.iso);
                      setView("daily");
                    }}
                    className={`studio-cal-cell ${c.outside ? "outside" : ""} ${isSelected ? "selected" : ""}`}
                  >
                    <div className="row-between" style={{ width: "100%" }}>
                      <span className={`tabular ${isToday ? "studio-cal-today" : ""}`}>
                        {c.day}
                      </span>
                      {total > 0 && (
                        <span className="tabular text-xs" style={{ color: isSelected ? "var(--ink)" : "var(--ink-muted)", fontSize: "0.66rem", fontWeight: isSelected ? 600 : 400 }}>
                          {total}
                        </span>
                      )}
                    </div>
                    <div className="studio-cal-dots">
                      {dayEvents.slice(0, 2).map((ev) => {
                        const cs = getColorSpec(ev.color);
                        return (
                          <span
                            key={`e-${ev.id}`}
                            className="studio-cal-tag ellipsis"
                            data-tip={ev.visibility === "private" ? `${ev.title} (Private)` : ev.title}
                            style={{
                              background: cs.bg,
                              color: cs.fg,
                              border: `1px solid ${cs.border}`,
                            }}
                          >
                            {ev.visibility === "private" ? `• ${ev.title}` : ev.title}
                          </span>
                        );
                      })}
                      {dayEvents.length < 2 &&
                        dayBookings.slice(0, 2 - dayEvents.length).map((b) => (
                          <span
                            key={`b-${b.id}`}
                            className="studio-cal-tag ellipsis"
                            data-tip={`${b.start_at.slice(11, 16)} ${b.title}`}
                            style={{ opacity: 0.72 }}
                          >
                            {b.start_at.slice(11, 16)} {b.title}
                          </span>
                        ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Agenda Panel */}
          <div className="studio-cal-agenda">
            <div className="row-between" style={{ borderBottom: "1px solid var(--hairline)", paddingBottom: 10 }}>
              <div>
                <div className="section-label">Selected</div>
                <div className="tabular" style={{ fontSize: "0.9rem", fontWeight: 500, marginTop: 2 }}>
                  {selectedReadable}
                </div>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setView("daily")}>
                Day View
              </button>
            </div>

            {selectedEvents.length === 0 && selectedBookings.length === 0 ? (
              <div className="muted text-sm" style={{ padding: "18px 0" }}>
                No events scheduled.
              </div>
            ) : (
              <div className="stack-xs" style={{ overflowY: "auto" }}>
                {selectedEvents.map((ev) => {
                  const cs = getColorSpec(ev.color);
                  return (
                    <div
                      key={`ev-${ev.id}`}
                      className="studio-agenda-item"
                    >
                      <div className="row-between">
                        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                          <span
                            className="tabular text-xs"
                            style={{
                              background: cs.bg,
                              color: cs.fg,
                              border: `1px solid ${cs.border}`,
                              padding: "1px 7px",
                              fontWeight: 500,
                            }}
                          >
                            {ev.event_time || "ALL DAY"} · {ev.category}
                          </span>
                          {ev.visibility === "private" && (
                            <span className="badge" style={{ gap: 4 }}>
                              <Lock size={10} strokeWidth={1.8} /> Private
                            </span>
                          )}
                        </div>
                        {user && (ev.created_by === user.id || (role === "admin" && ev.visibility !== "private")) && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            onClick={() => void handleDelete(ev)}
                            aria-label="Delete event"
                            data-tip="Remove event"
                          >
                            <Trash2 size={13} strokeWidth={1.65} />
                          </button>
                        )}
                      </div>
                      <div className="text-sm" style={{ fontWeight: 500 }}>{ev.title}</div>
                      {ev.notes && <div className="muted text-xs">{ev.notes}</div>}
                    </div>
                  );
                })}

                {selectedBookings.map((b) => (
                  <div key={`bk-${b.id}`} className="studio-agenda-item">
                    <span className="tabular muted text-xs">
                      {b.start_at.slice(11, 16)}–{b.end_at.slice(11, 16)} · {b.room_name}
                    </span>
                    <div className="text-sm" style={{ fontWeight: 500 }}>{b.title}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : view === "private" ? (
        /* Private Notes View — Matched Fixed Height */
        <div className="card studio-cal-fixed-h stack-md" style={{ padding: 20, overflowY: "auto" }}>
          <div className="row-between" style={{ borderBottom: "1px solid var(--hairline)", paddingBottom: 12 }}>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="cal-nav-btn prev" onClick={() => shiftMonth(-1)} aria-label="Previous month">
                <ChevronLeft size={16} strokeWidth={1.65} />
              </button>
              <span className="tabular" style={{ fontSize: "1.02rem", fontWeight: 500 }}>
                {MONTHS[viewMonth]} {viewYear}
              </span>
              <button type="button" className="cal-nav-btn next" onClick={() => shiftMonth(1)} aria-label="Next month">
                <ChevronRight size={16} strokeWidth={1.65} />
              </button>
            </div>
            <span className="badge" style={{ gap: 4 }}>
              <Lock size={11} strokeWidth={1.8} /> Visible only to you
            </span>
          </div>

          {(() => {
            const privateEvents = events.filter((e) => e.visibility === "private");
            if (privateEvents.length === 0) {
              return (
                <div className="muted text-sm" style={{ padding: "20px 0" }}>
                  {canPublic
                    ? "No private notes this month — click Add Event and select Private so only you can see it."
                    : "No private notes this month — click Add Note to save a reminder only you can see."}
                </div>
              );
            }
            return (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: 120 }}>Date</th>
                      <th style={{ width: 100 }}>Time</th>
                      <th>Note</th>
                      <th className="num" aria-label="Remove" />
                    </tr>
                  </thead>
                  <tbody>
                    {privateEvents.map((ev) => (
                      <tr key={`prv-${ev.id}`}>
                        <td className="tabular muted">{ev.event_date}</td>
                        <td className="tabular muted">{ev.event_time || "ALL DAY"}</td>
                        <td className="cell-sans">
                          <div style={{ fontWeight: 500 }}>{ev.title}</div>
                          {ev.notes && <div className="muted text-xs">{ev.notes}</div>}
                        </td>
                        <td className="num">
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            onClick={() => void handleDelete(ev)}
                            aria-label="Delete private note"
                            data-tip="Remove note"
                          >
                            <Trash2 size={13} strokeWidth={1.65} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </div>
      ) : (
        /* Daily View — Matched Fixed Height */
        <div className="card studio-cal-fixed-h stack-md" style={{ padding: 20, overflowY: "auto" }}>
          <div className="row-between" style={{ borderBottom: "1px solid var(--hairline)", paddingBottom: 12 }}>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="cal-nav-btn prev" onClick={() => shiftDay(-1)} aria-label="Previous day">
                <ChevronLeft size={16} strokeWidth={1.65} />
              </button>
              <span className="tabular" style={{ fontSize: "1.02rem", fontWeight: 500 }}>
                {selectedReadable}
              </span>
              <button type="button" className="cal-nav-btn next" onClick={() => shiftDay(1)} aria-label="Next day">
                <ChevronRight size={16} strokeWidth={1.65} />
              </button>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                const now = new Date();
                setSelectedIso(todayIso);
                setViewYear(now.getFullYear());
                setViewMonth(now.getMonth());
              }}
            >
              Today
            </button>
          </div>

          {selectedEvents.length === 0 && selectedBookings.length === 0 ? (
            <div className="muted text-sm" style={{ padding: "20px 0" }}>
              Clear schedule for {selectedReadable}.
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: 120 }}>Time</th>
                    <th>Title</th>
                    <th>Type / Room</th>
                    <th className="num" aria-label="Remove" />
                  </tr>
                </thead>
                <tbody>
                  {selectedEvents.map((ev) => {
                    const cs = getColorSpec(ev.color);
                    return (
                      <tr key={`dev-${ev.id}`}>
                        <td className="tabular">
                          <span
                            style={{
                              display: "inline-block",
                              background: cs.bg,
                              color: cs.fg,
                              border: `1px solid ${cs.border}`,
                              padding: "2px 8px",
                              fontSize: "0.75rem",
                              fontWeight: 500,
                            }}
                          >
                            {ev.event_time || "All day"}
                          </span>
                        </td>
                        <td className="cell-sans">
                          <div className="row" style={{ gap: 6 }}>
                            <span style={{ fontWeight: 500 }}>{ev.title}</span>
                            {ev.visibility === "private" && (
                              <span className="badge" style={{ gap: 4 }}>
                                <Lock size={10} strokeWidth={1.8} /> Private
                              </span>
                            )}
                          </div>
                          {ev.notes && <div className="muted text-xs">{ev.notes}</div>}
                        </td>
                        <td className="cell-sans muted">{ev.category}</td>
                        <td className="num">
                          {user && (ev.created_by === user.id || (role === "admin" && ev.visibility !== "private")) && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon"
                              onClick={() => void handleDelete(ev)}
                              aria-label="Delete event"
                            >
                              <Trash2 size={13} strokeWidth={1.65} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {selectedBookings.map((b) => (
                    <tr key={`dbk-${b.id}`}>
                      <td className="tabular">{b.start_at.slice(11, 16)}–{b.end_at.slice(11, 16)}</td>
                      <td className="cell-sans" style={{ fontWeight: 500 }}>{b.title}</td>
                      <td className="cell-sans muted">{b.room_name}</td>
                      <td />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title={canPublic ? "Add Calendar Event" : "Add Private Note"}>
        <form onSubmit={(e) => void handleCreate(e)} className="stack-md">
          <label className="field">
            <span className="field-label">{canPublic ? "Event Title" : "Note Title"}</span>
            <input
              required
              className="input-box"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={canPublic ? "Client Pin-Up / Municipal Submission" : "Personal reminder or task"}
            />
          </label>
          <div className="grid-2">
            <DatePicker label="Date" value={evDate} onChange={setEvDate} />
            <TimeWheelPicker label="Time (optional)" value={evTime} onChange={setEvTime} allowAllDay />
          </div>
          <div className="grid-2" style={{ alignItems: "end" }}>
            <Select
              label="Category"
              value={evCategory}
              onChange={setEvCategory}
              options={["Studio Event", "Review", "Deadline", "Holiday"].map((v) => ({ value: v, label: v }))}
            />
            {canPublic ? (
              <div className="field">
                <span className="field-label">Visibility</span>
                <div className="row" role="radiogroup" aria-label="Visibility" style={{ gap: 18, minHeight: 38 }}>
                  <Radio
                    name="calendar-visibility"
                    checked={evVisibility === "public"}
                    onChange={() => setEvVisibility("public")}
                    label="Public"
                  />
                  <Radio
                    name="calendar-visibility"
                    checked={evVisibility === "private"}
                    onChange={() => setEvVisibility("private")}
                    label="Private"
                  />
                </div>
              </div>
            ) : (
              <div className="field">
                <span className="field-label">Visibility</span>
                <div
                  className="row"
                  style={{
                    height: 38,
                    gap: 6,
                    padding: "0 10px",
                    border: "1px solid var(--hairline)",
                    background: "var(--surface)",
                    fontSize: "0.82rem",
                    color: "var(--ink-secondary)",
                  }}
                >
                  <Lock size={13} strokeWidth={1.65} /> Private (only you)
                </div>
              </div>
            )}
          </div>
          <div className="field">
            <span className="field-label">Color Tag</span>
            <div className="row" style={{ gap: 8 }}>
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setEvColor(c.id)}
                  className={`btn btn-sm color-swatch-btn ${evColor === c.id ? "active" : ""}`}
                  style={{
                    background: c.bg,
                    color: c.fg,
                    border: `1px solid ${c.border}`,
                    outline: evColor === c.id ? "2px solid var(--ink)" : "none",
                    outlineOffset: 2,
                  }}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
          <AutoGrowTextarea label="Notes" rows={2} value={evNotes} onChange={setEvNotes} />
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <FloodButton type="submit" loading={saving}>
              {saving ? "Saving..." : canPublic ? "Add Event" : "Save Note"}
            </FloodButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
