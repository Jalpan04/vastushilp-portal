import { NextRequest, NextResponse } from "next/server";
import { requireEmployee } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const numId = Number(id);
  const db = getDb();

  const existing = db
    .prepare("SELECT id, title, created_by FROM studio_events WHERE id = ?")
    .get(numId) as { id: number; title: string; created_by: number | null } | undefined;

  if (!existing) return NextResponse.json({ error: "Event not found." }, { status: 404 });
  if (existing.created_by !== auth.user.id && auth.role !== "admin") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  db.prepare("DELETE FROM studio_events WHERE id = ?").run(numId);
  logActivity(auth.user, "delete", "calendar", String(numId), `Removed calendar event: ${existing.title}`);
  return NextResponse.json({ ok: true });
}
