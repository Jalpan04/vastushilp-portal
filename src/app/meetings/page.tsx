"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Tabs } from "@/components/ui/Tabs";
import { WeekStrip, getMonday, toIsoDay } from "@/components/ui/WeekStrip";
import { Modal } from "@/components/ui/Modal";
import { AccentButton, FloodButton, HoldToConfirmButton } from "@/components/ui/Button";
import { BackLink } from "@/components/ui/BackLink";
import { AutoGrowTextarea, Checkbox } from "@/components/ui/Inputs";
import { TimeRangePicker } from "@/components/ui/TimeRangePicker";
import { playConfirmationTone } from "@/lib/audio";

interface Room {
  id: number;
  name: string;
  capacity: number;
  equipment: string;
}

interface Booking {
  id: number;
  room_id: number;
  room_name: string;
  user_id: number;
  title: string;
  project_name: string;
  organizer_name: string;
  start_at: string;
  end_at: string;
  attendees: number;
  notes: string;
  status: "confirmed" | "cancelled" | "overridden";
  override_reason: string | null;
  is_blocked: number;
}

const HOURS = Array.from({ length: 11 }, (_, i) => i + 9);

export default function RoomsPage() {
  const { user, role, openSignIn } = useAuth();
  const { toast } = useToast();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>(() => toIsoDay(new Date()));
  const [weekStart, setWeekStart] = useState<Date>(() => getMonday(new Date()));
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [title, setTitle] = useState("");
  const [projectName, setProjectName] = useState("");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("11:00");
  const [attendees, setAttendees] = useState(4);
  const [notes, setNotes] = useState("");
  const [override, setOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/rooms", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { rooms: Room[] }) => {
        const list = d.rooms || [];
        setRooms(list);
        if (list.length > 0) setSelectedRoomId(String(list[0].id));
      })
      .catch(() => {});
  }, []);

  const loadBookings = useCallback(async () => {
    try {
      const res = await fetch(`/api/bookings?date=${encodeURIComponent(selectedDate)}`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { bookings: Booking[] };
        setBookings(data.bookings || []);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const activeRoom = rooms.find((r) => String(r.id) === selectedRoomId);
  const activeBookings = bookings.filter(
    (b) => b.status === "confirmed" && String(b.room_id) === selectedRoomId
  );

  const openNew = (hour?: number) => {
    if (!user) {
      openSignIn();
      return;
    }
    setEditingBooking(null);
    setTitle("");
    setProjectName("");
    const h = hour ?? 10;
    setStartTime(`${String(h).padStart(2, "0")}:00`);
    setEndTime(`${String(Math.min(h + 1, 20)).padStart(2, "0")}:00`);
    setAttendees(4);
    setNotes("");
    setOverride(false);
    setOverrideReason("");
    setFormError("");
    setDrawerOpen(true);
  };

  const openEdit = (b: Booking) => {
    setEditingBooking(b);
    setTitle(b.title);
    setProjectName(b.project_name);
    setStartTime(b.start_at.slice(11, 16));
    setEndTime(b.end_at.slice(11, 16));
    setAttendees(b.attendees);
    setNotes(b.notes);
    setOverride(false);
    setOverrideReason("");
    setFormError("");
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      const url = editingBooking ? `/api/bookings/${editingBooking.id}` : "/api/bookings";
      const method = editingBooking ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room_id: Number(selectedRoomId),
          title,
          project_name: projectName,
          start_at: `${selectedDate}T${startTime}:00`,
          end_at: `${selectedDate}T${endTime}:00`,
          attendees,
          notes,
          override: role === "admin" ? override : false,
          override_reason: role === "admin" ? overrideReason : "",
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error || "Could not save reservation.");
        return;
      }
      playConfirmationTone();
      setDrawerOpen(false);
      toast(editingBooking ? "Booking updated" : "Room booked");
      void loadBookings();
    } catch {
      setFormError("Server unreachable.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (b: Booking) => {
    const res = await fetch(`/api/bookings/${b.id}`, { method: "DELETE" });
    if (res.ok) {
      setDrawerOpen(false);
      toast(`Cancelled "${b.title}"`);
      void loadBookings();
    } else {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setFormError(data.error || "Could not cancel booking.");
    }
  };

  const shiftWeek = (deltaDays: number) => {
    const next = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + deltaDays);
    setWeekStart(next);
    setSelectedDate(toIsoDay(next));
  };

  return (
    <div className="container page-section">
      <BackLink fallbackHref="/work" />
      <div className="page-header">
        <h1 className="page-title">Meetings</h1>
        {user ? (
          <AccentButton size="sm" onClick={() => openNew()}>
            <Plus size={15} strokeWidth={1.65} /> Schedule Meeting
          </AccentButton>
        ) : (
          <FloodButton size="sm" onClick={openSignIn}>
            Sign In to Book
          </FloodButton>
        )}
      </div>

      <div data-tour="meetings-main">
        <div className="row-between" style={{ marginBottom: 18 }}>
          {rooms.length > 0 && (
            <Tabs
              items={rooms.map((r) => ({ id: String(r.id), label: r.name }))}
              activeId={selectedRoomId}
              onChange={setSelectedRoomId}
            />
          )}
          <div className="row">
            <button type="button" className="btn btn-hairline btn-sm" onClick={() => shiftWeek(-7)} aria-label="Previous week">
              <ChevronLeft size={14} strokeWidth={1.65} />
            </button>
            <span className="tabular muted text-xs">{selectedDate}</span>
            <button type="button" className="btn btn-hairline btn-sm" onClick={() => shiftWeek(7)} aria-label="Next week">
              <ChevronRight size={14} strokeWidth={1.65} />
            </button>
          </div>
        </div>

        <WeekStrip weekStart={weekStart} selectedDate={selectedDate} onSelect={setSelectedDate} />
      </div>

      {activeRoom && (
        <div className="row-between tabular muted text-xs" style={{ padding: "10px 0 18px" }}>
          <span>{activeRoom.capacity} seats</span>
          <span>{activeRoom.equipment || "Standard setup"}</span>
        </div>
      )}

      <div
        key={selectedRoomId}
        className="page-transition"
        style={{
          border: "1px solid var(--hairline)",
          display: "grid",
          gridTemplateColumns: "84px 1fr",
          background: "var(--bg)",
        }}
      >
        {/* Left Hour Rail */}
        <div style={{ borderRight: "1px solid var(--hairline)", background: "var(--surface)" }}>
          {HOURS.map((hour, i) => (
            <div
              key={hour}
              className="tabular muted"
              style={{
                height: 54,
                padding: "14px 12px",
                fontSize: "0.78rem",
                borderBottom: i === HOURS.length - 1 ? "none" : "1px solid var(--hairline)",
              }}
            >
              {String(hour).padStart(2, "0")}:00
            </div>
          ))}
        </div>

        {/* Right Timeline Surface (Open Slots + Continuous Booking Blocks) */}
        <div style={{ position: "relative", height: HOURS.length * 54, overflow: "hidden" }}>
          {HOURS.map((hour, i) => {
            const slotStartMin = hour * 60;
            const slotEndMin = (hour + 1) * 60;
            const isCovered = activeBookings.some((b) => {
              const [sh, sm] = b.start_at.slice(11, 16).split(":").map(Number);
              const [eh, em] = b.end_at.slice(11, 16).split(":").map(Number);
              return sh * 60 + sm < slotEndMin && eh * 60 + em > slotStartMin;
            });
            return (
              <div
                key={hour}
                style={{
                  height: 54,
                  borderBottom: i === HOURS.length - 1 ? "none" : "1px solid var(--hairline)",
                }}
              >
                {loading && bookings.length === 0 ? (
                  <div className="muted text-xs" style={{ padding: "16px 14px" }}>Checking...</div>
                ) : isCovered ? null : user ? (
                  <button
                    type="button"
                    className="schedule-slot-btn"
                    style={{ height: "100%" }}
                    onClick={() => openNew(hour)}
                  >
                    <span>Open</span>
                    <span className="schedule-slot-hint">+ Book {String(hour).padStart(2, "0")}:00</span>
                  </button>
                ) : (
                  <div className="muted text-xs" style={{ padding: "16px 14px" }}>Open</div>
                )}
              </div>
            );
          })}

          {activeBookings.map((b) => {
            const [sh, sm] = b.start_at.slice(11, 16).split(":").map(Number);
            const [eh, em] = b.end_at.slice(11, 16).split(":").map(Number);
            const startMin = Math.max(9 * 60, sh * 60 + sm);
            const endMin = Math.min(20 * 60, eh * 60 + em);
            if (endMin <= startMin) return null;

            const top = ((startMin - 9 * 60) / 60) * 54 + 3;
            const height = Math.max(36, ((endMin - startMin) / 60) * 54 - 6);
            const isTall = height >= 110;
            const canEdit = user && (b.user_id === user.id || role === "admin");

            return (
              <div
                key={b.id}
                className={`booking-block ${b.is_blocked ? "blocked" : ""}`}
                style={{
                  position: "absolute",
                  left: 8,
                  right: 8,
                  top,
                  height,
                  alignItems: isTall ? "flex-start" : "center",
                  padding: isTall ? "16px 20px" : "10px 14px",
                  zIndex: 2,
                }}
              >
                <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: isTall ? 6 : 2 }}>
                  <div
                    className="ellipsis"
                    data-tip={b.project_name ? `${b.title} — ${b.project_name}` : b.title}
                    style={{
                      fontSize: isTall ? "1.2rem" : "0.875rem",
                      fontWeight: isTall ? 400 : 500,
                      letterSpacing: isTall ? "-0.015em" : undefined,
                      lineHeight: 1.25,
                    }}
                  >
                    {b.title}
                    {b.project_name && (
                      <span style={{ opacity: 0.72, fontWeight: 400 }}> — {b.project_name}</span>
                    )}
                  </div>
                  <div className="tabular" style={{ fontSize: isTall ? "0.84rem" : "0.75rem", opacity: 0.8 }}>
                    {b.start_at.slice(11, 16)}–{b.end_at.slice(11, 16)} · {b.organizer_name} ({b.attendees})
                  </div>
                  {isTall && b.notes && (
                    <div className="ellipsis" data-tip={b.notes} style={{ fontSize: "0.82rem", opacity: 0.68, marginTop: 4 }}>
                      {b.notes}
                    </div>
                  )}
                </div>
                {canEdit && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{
                      borderColor: b.is_blocked ? "#000" : "rgba(255,255,255,0.45)",
                      color: b.is_blocked ? "#000" : "#fff",
                      flexShrink: 0,
                    }}
                    onClick={() => openEdit(b)}
                  >
                    Edit
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <Modal
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingBooking ? "Manage Reservation" : "Reserve Room"}
        subtitle={`${activeRoom?.name || ""} — ${selectedDate}`}
      >
        <form onSubmit={(e) => void handleSave(e)} className="stack-md">
          <label className="field">
            <span className="field-label">Meeting Title</span>
            <input required className="input-underline" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Client Pin-Up Review" />
          </label>
          <label className="field">
            <span className="field-label">Project (optional)</span>
            <input className="input-underline" value={projectName} onChange={(e) => setProjectName(e.target.value)} />
          </label>
          <TimeRangePicker
            startTime={startTime}
            endTime={endTime}
            onChange={(s, e) => {
              setStartTime(s);
              setEndTime(e);
            }}
          />
          <label className="field">
            <span className="field-label">Attendees</span>
            <input type="number" min={1} max={100} className="input-box tabular" value={attendees} onChange={(e) => setAttendees(Number(e.target.value))} />
          </label>
          <AutoGrowTextarea label="Notes" rows={2} value={notes} onChange={setNotes} />

          {role === "admin" && !editingBooking && (
            <div className="card card-muted stack-sm" style={{ padding: 14 }}>
              <Checkbox checked={override} onChange={setOverride} label="Override overlapping booking" />
              {override && (
                <label className="field">
                  <span className="field-label">Reason</span>
                  <input className="input-box" value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} placeholder="Urgent partner review" />
                </label>
              )}
            </div>
          )}

          {formError && <div className="field-error">{formError}</div>}

          <div className="row-between" style={{ paddingTop: 10 }}>
            {editingBooking ? (
              <HoldToConfirmButton label="Hold to Cancel" onConfirm={() => void handleCancel(editingBooking)} />
            ) : (
              <span />
            )}
            <AccentButton type="submit" loading={saving}>
              {saving ? "Saving..." : editingBooking ? "Save Changes" : "Confirm Booking"}
            </AccentButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
