import type Database from "better-sqlite3";

export interface BookingInput {
  room_id: number;
  user_id: number;
  title: string;
  project_name: string;
  organizer_name: string;
  start_at: string;
  end_at: string;
  attendees: number;
  notes: string;
  is_blocked?: boolean;
  override?: boolean;
  override_reason?: string;
}

export interface ConflictError {
  ok: false;
  code: "INVALID_RANGE" | "CONFLICT";
  message: string;
  conflicts?: Array<{ id: number; title: string; organizer_name: string; start_at: string; end_at: string }>;
}

export function createBookingAtomic(
  db: Database.Database,
  input: BookingInput,
  isAdmin: boolean
): { ok: true; id: number; overriddenCount: number } | ConflictError {
  const start = new Date(input.start_at).getTime();
  const end = new Date(input.end_at).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return { ok: false, code: "INVALID_RANGE", message: "End time must be after start time." };
  }

  const tx = db.transaction(() => {
    const room = db
      .prepare("SELECT id FROM rooms WHERE id = ? AND active = 1")
      .get(input.room_id) as { id: number } | undefined;
    if (!room) {
      return { ok: false as const, code: "INVALID_RANGE" as const, message: "Selected meeting room is unavailable." };
    }

    const conflicts = db
      .prepare(
        `SELECT id, title, organizer_name, start_at, end_at
         FROM bookings
         WHERE room_id = ?
           AND status = 'confirmed'
           AND start_at < ?
           AND end_at > ?`
      )
      .all(input.room_id, input.end_at, input.start_at) as Array<{
      id: number;
      title: string;
      organizer_name: string;
      start_at: string;
      end_at: string;
    }>;

    if (conflicts.length > 0 && !(isAdmin && input.override)) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: `Time slot overlaps with "${conflicts[0].title}" (${conflicts[0].organizer_name}).`,
        conflicts,
      };
    }

    let overriddenCount = 0;
    if (conflicts.length > 0 && isAdmin && input.override) {
      const updateStmt = db.prepare(
        `UPDATE bookings
         SET status = 'overridden', overridden_by = ?, override_reason = ?, updated_at = datetime('now')
         WHERE id = ?`
      );
      for (const c of conflicts) {
        updateStmt.run(input.user_id, input.override_reason || "Reassigned by Studio Admin", c.id);
        overriddenCount++;
      }
    }

    const res = db
      .prepare(
        `INSERT INTO bookings (room_id, user_id, title, project_name, organizer_name, start_at, end_at, attendees, notes, is_blocked)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.room_id,
        input.user_id,
        input.title,
        input.project_name,
        input.organizer_name,
        input.start_at,
        input.end_at,
        input.attendees,
        input.notes,
        input.is_blocked && isAdmin ? 1 : 0
      );

    return { ok: true as const, id: Number(res.lastInsertRowid), overriddenCount };
  });

  return tx.immediate();
}
