import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, requireGate } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";
import { roomCreateSchema } from "@/lib/validation";

export async function GET() {
  const gate = await requireGate();
  if (!gate.ok) return gate.response;
  const db = getDb();
  const rooms = db.prepare("SELECT * FROM rooms WHERE active = 1 ORDER BY id ASC").all();
  return NextResponse.json({ rooms });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const parsed = roomCreateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid room details." }, { status: 400 });

  const db = getDb();
  try {
    const res = db
      .prepare("INSERT INTO rooms (name, capacity, equipment) VALUES (?, ?, ?)")
      .run(parsed.data.name, parsed.data.capacity, parsed.data.equipment);
    logActivity(auth.user, "create", "room", Number(res.lastInsertRowid), `Added room: ${parsed.data.name}`);
    return NextResponse.json({ room: db.prepare("SELECT * FROM rooms WHERE id = ?").get(res.lastInsertRowid) }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "A room with this name already exists." }, { status: 409 });
  }
}
