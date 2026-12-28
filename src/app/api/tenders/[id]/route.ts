import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRoles } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";

const patchSchema = z.object({
  status: z.enum(["Draft", "Floating", "Evaluation", "Awarded", "Closed"]).optional(),
  vendor_name: z.string().max(140).optional(),
  notes: z.string().max(1000).optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRoles(["admin", "studio_lead", "accounts"], "Admin, Studio Lead, or Accounts permission required.");
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const numId = Number(id);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid tender update." }, { status: 400 });
  }

  const db = getDb();
  const existing = db.prepare("SELECT * FROM tenders WHERE id = ?").get(numId) as Record<string, unknown> | undefined;
  if (!existing) return NextResponse.json({ error: "Tender not found." }, { status: 404 });

  db.prepare(
    `UPDATE tenders SET status = ?, vendor_name = ?, notes = ? WHERE id = ?`
  ).run(
    parsed.data.status ?? existing.status,
    parsed.data.vendor_name ?? existing.vendor_name,
    parsed.data.notes ?? existing.notes,
    numId
  );

  const tender = db.prepare("SELECT * FROM tenders WHERE id = ?").get(numId);
  logActivity(auth.user, "update", "tender", String(existing.tender_ref), `Updated tender ${existing.tender_ref}`);
  return NextResponse.json({ tender });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRoles(["admin", "studio_lead", "accounts"], "Admin, Studio Lead, or Accounts permission required.");
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const numId = Number(id);
  const db = getDb();
  const existing = db.prepare("SELECT tender_ref FROM tenders WHERE id = ?").get(numId) as { tender_ref: string } | undefined;
  if (!existing) return NextResponse.json({ error: "Tender not found." }, { status: 404 });

  db.prepare("DELETE FROM tenders WHERE id = ?").run(numId);
  logActivity(auth.user, "delete", "tender", existing.tender_ref, `Deleted tender ${existing.tender_ref}`);
  return NextResponse.json({ ok: true });
}
