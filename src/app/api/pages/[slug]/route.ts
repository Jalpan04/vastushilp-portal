import { NextRequest, NextResponse } from "next/server";
import { requireGate, requireRoles } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";
import { CORE_PAGE_SLUGS } from "@/lib/format";
import { pageSchema } from "@/lib/validation";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const gate = await requireGate();
  if (!gate.ok) return gate.response;
  const { slug } = await params;
  const session = gate.session;
  const db = getDb();
  const page = db.prepare("SELECT * FROM pages WHERE slug = ?").get(slug) as
    | { slug: string; title: string; content: string; version: string; visibility: "guest" | "employee"; updated_at: string }
    | undefined;

  if (!page) return NextResponse.json({ error: "Page not found." }, { status: 404 });
  if (page.visibility === "employee" && session.role === "guest") {
    return NextResponse.json({ error: "Sign in with your studio account to read this document." }, { status: 403 });
  }
  return NextResponse.json({ page });
}

const CORE_SLUGS = new Set<string>(CORE_PAGE_SLUGS);

export async function PUT(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await requireRoles(["admin", "dev"], "Admin or Dev permission required.");
  if (!auth.ok) return auth.response;
  const { slug } = await params;
  const cleanSlug = slug.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,78}$/.test(cleanSlug)) {
    return NextResponse.json({ error: "Slug must use lowercase letters, numbers, and hyphens only." }, { status: 400 });
  }
  const body = await req.json().catch(() => null);
  const parsed = pageSchema.safeParse({ ...body, slug: cleanSlug });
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
  ).run(cleanSlug, parsed.data.title, parsed.data.content, parsed.data.version, parsed.data.visibility, auth.user.id);

  logActivity(auth.user, "update", "page", cleanSlug, `Updated page "${parsed.data.title}" (v${parsed.data.version})`);
  return NextResponse.json({ page: db.prepare("SELECT * FROM pages WHERE slug = ?").get(cleanSlug) });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await requireRoles(["admin", "dev"], "Admin or Dev permission required.");
  if (!auth.ok) return auth.response;
  const { slug } = await params;
  const cleanSlug = slug.trim().toLowerCase();

  if (CORE_SLUGS.has(cleanSlug)) {
    return NextResponse.json({ error: "Built-in portal documents cannot be deleted." }, { status: 400 });
  }

  const db = getDb();
  const existing = db.prepare("SELECT slug, title FROM pages WHERE slug = ?").get(cleanSlug) as
    | { slug: string; title: string }
    | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  db.prepare("DELETE FROM pages WHERE slug = ?").run(cleanSlug);
  logActivity(auth.user, "delete", "page", cleanSlug, `Deleted page "${existing.title}"`);
  return NextResponse.json({ ok: true });
}
