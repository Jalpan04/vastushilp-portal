import { NextRequest, NextResponse } from "next/server";
import { getDb, logActivity } from "@/lib/db";
import { requireAdmin, requireEmployee } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = getDb();
  const isNum = /^\d+$/.test(id);
  const row = db
    .prepare(
      `SELECT t.*, u.name as created_by_name, u.email as created_by_email
       FROM transmittals t
       LEFT JOIN users u ON u.id = t.created_by
       WHERE ${isNum ? "t.id = ?" : "t.transmittal_id = ?"}`
    )
    .get(isNum ? Number(id) : id) as Record<string, unknown> | undefined;

  if (!row) {
    return NextResponse.json({ error: "Transmittal not found." }, { status: 404 });
  }

  let drawings: unknown[] = [];
  let linkedIds: number[] = [];
  try {
    drawings = JSON.parse(String(row.drawings_json || "[]"));
  } catch {
    drawings = [];
  }
  try {
    linkedIds = JSON.parse(String(row.linked_file_ids_json || "[]"));
  } catch {
    linkedIds = [];
  }

  let linkedFiles: Array<Record<string, unknown>> = [];
  if (linkedIds.length > 0) {
    const placeholders = linkedIds.map(() => "?").join(",");
    linkedFiles = db
      .prepare(
        `SELECT id, title, category, version, original_name, size_bytes
         FROM files WHERE id IN (${placeholders})`
      )
      .all(...linkedIds) as Array<Record<string, unknown>>;
  }

  return NextResponse.json({
    transmittal: {
      ...row,
      drawings,
      linked_file_ids: linkedIds,
      linked_files: linkedFiles,
    },
  });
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
    .prepare("SELECT id, transmittal_id FROM transmittals WHERE id = ?")
    .get(Number(id)) as { id: number; transmittal_id: string } | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Transmittal not found." }, { status: 404 });
  }

  db.prepare("DELETE FROM transmittals WHERE id = ?").run(existing.id);
  logActivity(auth.user, "delete", "transmittal", existing.transmittal_id, `Deleted transmittal ${existing.transmittal_id}`);
  return NextResponse.json({ ok: true });
}
