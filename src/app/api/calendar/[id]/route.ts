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
    .prepare("SELECT id, title, visibility, created_by FROM studio_events WHERE id = ?")
    .get(numId) as { id: number; title: string; visibility: string; created_by: number | null } | undefined;

  if (!existing) return NextResponse.json({ error: "Event not found." }, { status: 404 });
  const canDelete =
    existing.created_by === auth.user.id ||
    (auth.role === "admin" && existing.visibility === "public");
  if (!canDelete) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  db.prepare("DELETE FROM studio_events WHERE id = ?").run(numId);
  logActivity(
    auth.user,
    "delete",
    "calendar",
    String(numId),
    existing.visibility === "private"
      ? "Removed private calendar note"
      : `Removed public calendar event: ${existing.title}`
  );
  return NextResponse.json({ ok: true });
}
