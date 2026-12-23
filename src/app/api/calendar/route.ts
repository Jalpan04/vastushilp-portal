import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession, requireEmployee } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";

const createSchema = z.object({
  title: z.string().min(2).max(160),
  event_date: z.string().min(8).max(20),
  event_time: z.string().max(10).optional().default(""),
  category: z.string().max(40).optional().default("Studio Event"),
  color: z.enum(["black", "white", "red", "green"]).optional().default("black"),
  notes: z.string().max(500).optional().default(""),
});

export async function GET(req: NextRequest) {
  const session = await getSession();
  const db = getDb();
  const month = req.nextUrl.searchParams.get("month"); // YYYY-MM

  const events = month
    ? db
        .prepare("SELECT * FROM studio_events WHERE event_date LIKE ? ORDER BY event_date ASC, event_time ASC")
        .all(`${month}%`)
    : db.prepare("SELECT * FROM studio_events ORDER BY event_date ASC, event_time ASC").all();

  const bookings = session.user
    ? month
      ? db
          .prepare(
            `SELECT b.id, b.title, b.start_at, b.end_at, r.name as room_name
             FROM bookings b JOIN rooms r ON r.id = b.room_id
             WHERE b.user_id = ? AND b.status = 'confirmed' AND b.start_at LIKE ?
             ORDER BY b.start_at ASC`
          )
          .all(session.user.id, `${month}%`)
      : []
    : [];

  return NextResponse.json({ events, bookings });
}

export async function POST(req: NextRequest) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter an event title and valid date." }, { status: 400 });
  }

  const db = getDb();
  const info = db
    .prepare(
      `INSERT INTO studio_events (title, event_date, event_time, category, color, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      parsed.data.title.trim(),
      parsed.data.event_date,
      parsed.data.event_time.trim(),
      parsed.data.category,
      parsed.data.color,
      parsed.data.notes.trim(),
      auth.user.id
    );

  const event = db.prepare("SELECT * FROM studio_events WHERE id = ?").get(info.lastInsertRowid);
  logActivity(auth.user, "create", "calendar", String(info.lastInsertRowid), `Added calendar event: ${parsed.data.title}`);
  return NextResponse.json({ event }, { status: 201 });
}
