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
  db.prepare(
    `UPDATE announcements
     SET title = ?, body = ?, category = ?, pinned = ?, visibility = ?, expires_at = ?, archived = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    d.title ?? existing.title,
    d.body ?? existing.body,
    d.category ?? existing.category,
    d.pinned !== undefined ? (d.pinned ? 1 : 0) : existing.pinned,
    d.visibility ?? existing.visibility,
    d.expires_at !== undefined ? d.expires_at : existing.expires_at,
    d.archived !== undefined ? (d.archived ? 1 : 0) : existing.archived,
    numId
  );

  logActivity(auth.user, "update", "announcement", numId, `Updated announcement #${numId}`);
  return NextResponse.json({ announcement: db.prepare("SELECT * FROM announcements WHERE id = ?").get(numId) });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRoles(["admin", "studio_lead"], "Admin or Studio Lead permission required.");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const db = getDb();
  db.prepare("DELETE FROM announcements WHERE id = ?").run(Number(id));
  logActivity(auth.user, "delete", "announcement", id, `Deleted announcement #${id}`);
  return NextResponse.json({ ok: true });
}

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Mark read shortcut
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const db = getDb();
  db.prepare("INSERT OR IGNORE INTO announcement_reads (announcement_id, user_id) VALUES (?, ?)").run(
    Number(id),
    auth.user.id
  );
  return NextResponse.json({ ok: true });
}
