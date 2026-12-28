import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

const createSchema = z.object({
  route: z.string().trim().min(1).max(240),
  selector: z.string().trim().min(1).max(400),
  text: z.string().max(240).optional().default(""),
  note: z.string().trim().min(1).max(2000),
});

export async function GET() {
  const session = await getSession();
  const db = getDb();

  if (session.role === "admin" || session.role === "dev") {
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

  if (session.user) {
    const notes = db
      .prepare(
        `SELECT id, user_id, author_name, author_email, route, selector, element_text AS text, note, created_at
         FROM dev_notes
         WHERE user_id = ?
         ORDER BY created_at DESC, id DESC
         LIMIT 150`
      )
      .all(session.user.id);
    return NextResponse.json({ notes });
  }

  return NextResponse.json({ notes: [] });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review note." }, { status: 400 });
  }

  const db = getDb();
  const authorName = session.user?.name || "Guest";
  const authorEmail = session.user?.email || "";
  const userId = session.user?.id ?? null;

  const info = db
    .prepare(
      `INSERT INTO dev_notes (user_id, author_name, author_email, route, selector, element_text, note)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(userId, authorName, authorEmail, parsed.data.route, parsed.data.selector, parsed.data.text, parsed.data.note);

  const created = db
    .prepare(
      `SELECT id, user_id, author_name, author_email, route, selector, element_text AS text, note, created_at
       FROM dev_notes WHERE id = ?`
    )
    .get(Number(info.lastInsertRowid));

  return NextResponse.json({ note: created }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  const db = getDb();
  const idParam = req.nextUrl.searchParams.get("id");

  if (!idParam) {
    if (session.role === "admin" || session.role === "dev") {
      db.prepare("DELETE FROM dev_notes").run();
      return NextResponse.json({ ok: true });
    }
    if (session.user) {
      db.prepare("DELETE FROM dev_notes WHERE user_id = ?").run(session.user.id);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const id = Number(idParam);
  if (!Number.isFinite(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid note id." }, { status: 400 });
  }

  if (session.role === "admin" || session.role === "dev") {
    db.prepare("DELETE FROM dev_notes WHERE id = ?").run(id);
    return NextResponse.json({ ok: true });
  }
  if (session.user) {
    db.prepare("DELETE FROM dev_notes WHERE id = ? AND user_id = ?").run(id, session.user.id);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Forbidden." }, { status: 403 });
}
