import { NextRequest, NextResponse } from "next/server";
import { getSession, requireAdmin } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";
import { pageSchema } from "@/lib/validation";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getSession();
  const db = getDb();
  const page = db.prepare("SELECT * FROM pages WHERE slug = ?").get(slug) as
    | { slug: string; title: string; content: string; version: string; visibility: "guest" | "employee"; updated_at: string }
    | undefined;

  if (!page) return NextResponse.json({ error: "Page not found." }, { status: 404 });
  if (page.visibility === "employee" && session.role === "guest") {
    return NextResponse.json({ error: "Sign in with your studio email to read this document." }, { status: 403 });
  }
  return NextResponse.json({ page });
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { slug } = await params;
  const body = await req.json().catch(() => null);
  const parsed = pageSchema.safeParse({ ...body, slug });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid page content." }, { status: 400 });
  }

  const db = getDb();
  db.prepare(
    `INSERT INTO pages (slug, title, content, version, visibility, updated_by, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(slug) DO UPDATE SET
       title = excluded.title,
       content = excluded.content,
       version = excluded.version,
       visibility = excluded.visibility,
       updated_by = excluded.updated_by,
       updated_at = datetime('now')`
  ).run(slug, parsed.data.title, parsed.data.content, parsed.data.version, parsed.data.visibility, auth.user.id);

  logActivity(auth.user, "update", "page", slug, `Updated page "${parsed.data.title}" (v${parsed.data.version})`);
  return NextResponse.json({ page: db.prepare("SELECT * FROM pages WHERE slug = ?").get(slug) });
}
