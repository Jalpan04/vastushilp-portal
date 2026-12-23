import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, logActivity } from "@/lib/db";
import { requireAdmin, requireEmployee } from "@/lib/auth";

const patchSchema = z.object({
  title: z.string().min(1).max(180).optional(),
  revision: z.string().min(1).max(16).optional(),
  status: z.string().min(1).max(40).optional(),
  last_issued_at: z.string().nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid drawing update." }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM drawings WHERE id = ?")
    .get(Number(id)) as Record<string, unknown> | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Drawing not found." }, { status: 404 });
  }

  db.prepare(
    `UPDATE drawings
     SET title = ?, revision = ?, status = ?, last_issued_at = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    parsed.data.title ?? existing.title,
    parsed.data.revision ?? existing.revision,
    parsed.data.status ?? existing.status,
    parsed.data.last_issued_at !== undefined ? parsed.data.last_issued_at : existing.last_issued_at,
    Number(id)
  );

  logActivity(
    auth.user,
    "update",
    "drawing",
    `${existing.project_name}:${existing.code}`,
    `Updated drawing ${existing.code} (${parsed.data.revision ?? existing.revision}, ${parsed.data.status ?? existing.status})`
  );

  const updated = db.prepare("SELECT * FROM drawings WHERE id = ?").get(Number(id));
  return NextResponse.json({ drawing: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = getDb();
  const existing = db
    .prepare("SELECT id, project_name, code FROM drawings WHERE id = ?")
    .get(Number(id)) as { id: number; project_name: string; code: string } | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Drawing not found." }, { status: 404 });
  }

  db.prepare("DELETE FROM drawings WHERE id = ?").run(existing.id);
  logActivity(auth.user, "delete", "drawing", `${existing.project_name}:${existing.code}`, `Deleted drawing ${existing.code}`);
  return NextResponse.json({ ok: true });
}
