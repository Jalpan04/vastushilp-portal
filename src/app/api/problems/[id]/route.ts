import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRoles } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";
import { storage } from "@/lib/storage";

const patchSchema = z.object({
  status: z.enum(["open", "resolved"]),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["dev", "admin"], "Developer or Admin permission required.");
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "Invalid report ID." }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }

  const db = getDb();
  const info = db
    .prepare("UPDATE problem_reports SET status = ? WHERE id = ?")
    .run(parsed.data.status, numId);
  if (info.changes === 0) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  logActivity(auth.user, "problem_status", "problem", numId, `Marked problem #${numId} ${parsed.data.status}`);
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["dev", "admin"], "Developer or Admin permission required.");
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "Invalid report ID." }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT screenshot_key FROM problem_reports WHERE id = ?")
    .get(numId) as { screenshot_key?: string } | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  db.prepare("DELETE FROM problem_reports WHERE id = ?").run(numId);
  if (existing.screenshot_key) {
    storage.deleteFile(existing.screenshot_key);
  }
  logActivity(auth.user, "delete", "problem", numId, `Deleted problem report #${numId}`);
  return NextResponse.json({ ok: true });
}
