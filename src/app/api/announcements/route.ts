import { NextRequest, NextResponse } from "next/server";
import { hasConsoleAccess, requireGate, requireRoles } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";
import { announcementSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const gate = await requireGate();
  if (!gate.ok) return gate.response;
  const session = gate.session;
  const includeArchived = req.nextUrl.searchParams.get("archived") === "1" && hasConsoleAccess(session.role);
  const db = getDb();
  const now = new Date().toISOString();

  const where: string[] = [];
  const params: unknown[] = [];

  if (!includeArchived) {
    where.push("a.archived = 0");
    where.push(
      "( (a.expires_at IS NOT NULL AND a.expires_at != '' AND a.expires_at > ?) OR ((a.expires_at IS NULL OR a.expires_at = '') AND (a.pinned = 1 OR datetime(a.created_at, '+2 days') > datetime('now'))) )"
    );
    params.push(now);
  }
  if (session.role === "guest") {
    where.push("a.visibility = 'public'");
  }

  const sql = `
    SELECT a.*, u.name as author_name,
      ${session.user ? "CASE WHEN r.user_id IS NULL THEN 1 ELSE 0 END as unread" : "0 as unread"}
    FROM announcements a
    LEFT JOIN users u ON u.id = a.author_id
    ${session.user ? "LEFT JOIN announcement_reads r ON r.announcement_id = a.id AND r.user_id = ?" : ""}
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY a.pinned DESC, a.updated_at DESC, a.id DESC
  `;

  const queryParams = session.user ? [session.user.id, ...params] : params;
  const rows = db.prepare(sql).all(...queryParams);
  return NextResponse.json({ announcements: rows });
}

export async function POST(req: NextRequest) {
  const auth = await requireRoles(["admin", "studio_lead"], "Admin or Studio Lead permission required.");
  if (!auth.ok) return auth.response;

  const parsed = announcementSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid announcement fields." }, { status: 400 });
  }

  const db = getDb();
  if (parsed.data.pinned && !parsed.data.archived) {
    const pinCount = (
      db.prepare("SELECT COUNT(*) AS c FROM announcements WHERE archived = 0 AND pinned = 1").get() as { c: number }
    ).c;
    if (pinCount >= 3) {
      return NextResponse.json(
        { error: "You can pin up to 3 notices. Unpin one first." },
        { status: 409 }
      );
    }
  }
  const info = db
    .prepare(
      `INSERT INTO announcements (title, body, category, pinned, visibility, expires_at, archived, author_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      parsed.data.title,
      parsed.data.body,
      parsed.data.category,
      parsed.data.pinned ? 1 : 0,
      parsed.data.visibility,
      parsed.data.expires_at || null,
      parsed.data.archived ? 1 : 0,
      auth.user.id
    );

  const id = Number(info.lastInsertRowid);
  logActivity(auth.user, "create", "announcement", id, `Published announcement: ${parsed.data.title}`);
  const row = db.prepare("SELECT * FROM announcements WHERE id = ?").get(id);
  return NextResponse.json({ announcement: row }, { status: 201 });
}
