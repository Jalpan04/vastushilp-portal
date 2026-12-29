import { NextRequest, NextResponse } from "next/server";
import { requireEmployee, requireGate } from "@/lib/auth";
import { createBookingAtomic } from "@/lib/bookings";
import { getDb, logActivity } from "@/lib/db";
import { bookingCreateSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const gate = await requireGate();
  if (!gate.ok) return gate.response;
  const session = gate.session;
  const isStaff = Boolean(session.user);
  const db = getDb();
  const roomId = req.nextUrl.searchParams.get("roomId");
  const date = req.nextUrl.searchParams.get("date");
  const mine = req.nextUrl.searchParams.get("mine") === "1";

  const where: string[] = [];
  const params: unknown[] = [];

  if (roomId) {
    where.push("b.room_id = ?");
    params.push(Number(roomId));
  }
  if (date) {
    where.push("substr(b.start_at, 1, 10) = ?");
    params.push(date);
  }
  if (mine) {
    if (!session.user) return NextResponse.json({ bookings: [] });
    where.push("b.user_id = ?");
    params.push(session.user.id);
  }
  if (!isStaff) {
    where.push("b.status = 'confirmed'");
  }

  const selectCols = isStaff
    ? "b.*, r.name as room_name"
    : "b.id, b.room_id, 'Reserved' as title, b.start_at, b.end_at, b.is_blocked, b.status, r.name as room_name";

  const rows = db
    .prepare(
      `SELECT ${selectCols}
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
       ORDER BY b.start_at ASC`
    )
    .all(...params);

  return NextResponse.json({ bookings: rows });
}

export async function POST(req: NextRequest) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const parsed = bookingCreateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Complete all required booking fields." }, { status: 400 });
  }

  const db = getDb();
  const result = createBookingAtomic(
    db,
    {
      room_id: parsed.data.room_id,
      user_id: auth.user.id,
      title: parsed.data.title,
      project_name: parsed.data.project_name,
      organizer_name: auth.user.name,
      start_at: parsed.data.start_at,
      end_at: parsed.data.end_at,
      attendees: parsed.data.attendees,
      notes: parsed.data.notes,
      is_blocked: parsed.data.is_blocked,
      override: parsed.data.override,
      override_reason: parsed.data.override_reason,
    },
    auth.role === "admin"
  );

  if (!result.ok) {
    return NextResponse.json(
      { error: result.message, code: result.code, conflicts: result.conflicts },
      { status: result.code === "CONFLICT" ? 409 : 400 }
    );
  }

  logActivity(
    auth.user,
    result.overriddenCount > 0 ? "override" : "create",
    "booking",
    result.id,
    `Booked "${parsed.data.title}" (${parsed.data.start_at})${result.overriddenCount ? ` — overrode ${result.overriddenCount} slot(s)` : ""}`
  );

  const row = db
    .prepare("SELECT b.*, r.name as room_name FROM bookings b JOIN rooms r ON r.id = b.room_id WHERE b.id = ?")
    .get(result.id);
  return NextResponse.json({ booking: row, overriddenCount: result.overriddenCount }, { status: 201 });
}
