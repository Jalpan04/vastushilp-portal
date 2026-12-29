import { NextRequest, NextResponse } from "next/server";
import { requireEmployee } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";
import { bookingUpdateSchema } from "@/lib/validation";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "Invalid booking ID." }, { status: 400 });
  }
  const db = getDb();

  const parsed = bookingUpdateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid fields." }, { status: 400 });

  const updateTx = db.transaction(() => {
    const existing = db.prepare("SELECT * FROM bookings WHERE id = ?").get(numId) as
      | { id: number; room_id: number; user_id: number; title: string; project_name: string; start_at: string; end_at: string; attendees: number; notes: string; status: string }
      | undefined;
    if (!existing) return { ok: false as const, status: 404, error: "Booking not found." };

    if (existing.user_id !== auth.user.id && auth.role !== "admin") {
      return { ok: false as const, status: 403, error: "You can only edit your own reservations." };
    }

    const nextStart = parsed.data.start_at ?? existing.start_at;
    const nextEnd = parsed.data.end_at ?? existing.end_at;
    const nextStatus = parsed.data.status ?? existing.status;

    if (nextStatus === "overridden" && auth.role !== "admin") {
      return { ok: false as const, status: 403, error: "Only admins can override bookings." };
    }
    if ((existing.status === "overridden" || existing.status === "cancelled") && nextStatus === "confirmed" && auth.role !== "admin") {
      return { ok: false as const, status: 409, error: "Cancelled or overridden bookings cannot be reactivated." };
    }

    const startMs = new Date(nextStart).getTime();
    const endMs = new Date(nextEnd).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      return { ok: false as const, status: 400, error: "End time must be after start time." };
    }

    if (nextStatus === "confirmed") {
      const conflict = db
        .prepare(
          `SELECT title FROM bookings
           WHERE room_id = ? AND id != ? AND status = 'confirmed' AND start_at < ? AND end_at > ?`
        )
        .get(existing.room_id, numId, nextEnd, nextStart) as { title: string } | undefined;
      if (conflict) {
        return { ok: false as const, status: 409, error: `Overlaps with "${conflict.title}".` };
      }
    }

    db.prepare(
      `UPDATE bookings
       SET title = ?, project_name = ?, start_at = ?, end_at = ?, attendees = ?, notes = ?, status = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      parsed.data.title ?? existing.title,
      parsed.data.project_name ?? existing.project_name,
      nextStart,
      nextEnd,
      parsed.data.attendees ?? existing.attendees,
      parsed.data.notes ?? existing.notes,
      nextStatus,
      numId
    );

    return { ok: true as const, nextStatus };
  });

  const result = updateTx.immediate();
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  logActivity(auth.user, "update", "booking", numId, `Updated booking #${numId} (${result.nextStatus})`);
  return NextResponse.json({ booking: db.prepare("SELECT * FROM bookings WHERE id = ?").get(numId) });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numId = Number(id);
  const db = getDb();

  const existing = db.prepare("SELECT id, user_id, title FROM bookings WHERE id = ?").get(numId) as
    | { id: number; user_id: number; title: string }
    | undefined;
  if (!existing) return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  if (existing.user_id !== auth.user.id && auth.role !== "admin") {
    return NextResponse.json({ error: "You can only cancel your own reservations." }, { status: 403 });
  }

  db.prepare("UPDATE bookings SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?").run(numId);
  logActivity(auth.user, "cancel", "booking", numId, `Cancelled booking "${existing.title}"`);
  return NextResponse.json({ ok: true });
}
