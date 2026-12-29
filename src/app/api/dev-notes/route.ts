import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRoles } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";

const createSchema = z.object({
  route: z.string().trim().min(1).max(240),
  selector: z.string().trim().min(1).max(400),
  text: z.string().max(240).optional().default(""),
  note: z.string().trim().min(1).max(2000),
});

export async function GET() {
  const auth = await requireRoles(["admin", "dev"], "Admin or Dev permission required.");
  if (!auth.ok) return NextResponse.json({ notes: [] });
  const db = getDb();

  const notes = db
    .prepare(
      `SELECT id, user_id, author_name, author_email, route, selector, element_text AS text, note, created_at
       FROM dev_notes
       ORDER BY created_at DESC, id DESC
       LIMIT 300`
    )
    .all();
  return NextResponse.json({ notes });
}

export async function POST(req: NextRequest) {
  const auth = await requireRoles(["admin", "dev"], "Admin or Dev permission required.");
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review note." }, { status: 400 });
  }

  const db = getDb();
  const info = db
    .prepare(
      `INSERT INTO dev_notes (user_id, author_name, author_email, route, selector, element_text, note)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      auth.user.id,
      auth.user.name,
      auth.user.email || "",
      parsed.data.route,
      parsed.data.selector,
      parsed.data.text,
      parsed.data.note
    );

  const created = db
    .prepare(
      `SELECT id, user_id, author_name, author_email, route, selector, element_text AS text, note, created_at
       FROM dev_notes WHERE id = ?`
    )
    .get(Number(info.lastInsertRowid));

  return NextResponse.json({ note: created }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireRoles(["admin", "dev"], "Admin or Dev permission required.");
  if (!auth.ok) return auth.response;

  const db = getDb();
  const idParam = req.nextUrl.searchParams.get("id");

  if (!idParam) {
    const info = db.prepare("DELETE FROM dev_notes").run();
    logActivity(auth.user, "delete", "dev_notes", "all", `Cleared ${info.changes} review notes`);
    return NextResponse.json({ ok: true });
  }

  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid note id." }, { status: 400 });
  }

  db.prepare("DELETE FROM dev_notes WHERE id = ?").run(id);
  logActivity(auth.user, "delete", "dev_notes", id, `Deleted review note #${id}`);
  return NextResponse.json({ ok: true });
}
