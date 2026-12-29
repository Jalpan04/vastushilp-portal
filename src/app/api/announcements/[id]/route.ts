import { NextRequest, NextResponse } from "next/server";
import { requireEmployee, requireRoles } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";
import { announcementSchema } from "@/lib/validation";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRoles(["admin", "studio_lead"], "Admin or Studio Lead permission required.");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numId = Number(id);
  const body = await req.json().catch(() => null);
  const parsed = announcementSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid fields." }, { status: 400 });
  }

  const db = getDb();
  const existing = db.prepare("SELECT * FROM announcements WHERE id = ?").get(numId) as Record<string, unknown> | undefined;
  if (!existing) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const d = parsed.data;
  const nextPinned = d.pinned !== undefined ? (d.pinned ? 1 : 0) : Number(existing.pinned);
  const nextArchived = d.archived !== undefined ? (d.archived ? 1 : 0) : Number(existing.archived);

  if (nextPinned === 1 && nextArchived === 0 && (Number(existing.pinned) !== 1 || Number(existing.archived) === 1)) {
    const pinCount = (
      db
        .prepare("SELECT COUNT(*) AS c FROM announcements WHERE archived = 0 AND pinned = 1 AND id != ?")
        .get(numId) as { c: number }
    ).c;
    if (pinCount >= 3) {
      return NextResponse.json(
        { error: "You can pin up to 3 notices. Unpin one first." },
        { status: 409 }
      );
    }
  }

  db.prepare(
    `UPDATE announcements
     SET title = ?, body = ?, category = ?, pinned = ?, visibility = ?, expires_at = ?, archived = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    d.title ?? existing.title,
    d.body ?? existing.body,
    d.category ?? existing.category,
    nextPinned,
    d.visibility ?? existing.visibility,
    d.expires_at !== undefined ? d.expires_at : existing.expires_at,
    nextArchived,
    numId
  );

  logActivity(auth.user, "update", "announcement", numId, `Updated announcement #${numId}`);
  return NextResponse.json({ announcement: db.prepare("SELECT * FROM announcements WHERE id = ?").get(numId) });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRoles(["admin", "studio_lead"], "Admin or Studio Lead permission required.");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "Invalid announcement ID." }, { status: 400 });
  }
  const db = getDb();
  const info = db.prepare("DELETE FROM announcements WHERE id = ?").run(numId);
  if (info.changes === 0) return NextResponse.json({ error: "Not found." }, { status: 404 });
  logActivity(auth.user, "delete", "announcement", numId, `Deleted announcement #${numId}`);
  return NextResponse.json({ ok: true });
}

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Mark read shortcut
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "Invalid announcement ID." }, { status: 400 });
  }
  const db = getDb();
  const exists = db.prepare("SELECT 1 FROM announcements WHERE id = ?").get(numId);
  if (!exists) return NextResponse.json({ error: "Announcement not found." }, { status: 404 });
  db.prepare("INSERT OR IGNORE INTO announcement_reads (announcement_id, user_id) VALUES (?, ?)").run(
    numId,
    auth.user.id
  );
  return NextResponse.json({ ok: true });
}
