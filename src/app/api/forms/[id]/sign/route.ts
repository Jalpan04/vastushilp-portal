import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireEmployee } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";

const signSchema = z.object({
  decision: z.enum(["approved", "declined"]),
  note: z.string().max(400).optional().default(""),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const numId = Number(id);
  const db = getDb();

  const row = db
    .prepare("SELECT id, ref_no, form_type, title, payload_json, status FROM form_submissions WHERE id = ?")
    .get(numId) as
    | { id: number; ref_no: string; form_type: string; title: string; payload_json: string; status: string }
    | undefined;

  if (!row || row.form_type !== "leave") {
    return NextResponse.json({ error: "Leave request not found." }, { status: 404 });
  }
  if (row.status === "approved" || row.status === "settled") {
    return NextResponse.json({ error: "This leave request is already finalized." }, { status: 409 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = signSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid decision." }, { status: 400 });
  }

  const payload = JSON.parse(row.payload_json || "{}") as Record<string, unknown>;
  const now = new Date().toISOString();
  let matched = false;

  if (Number(payload.signatory1Id) === auth.user.id) {
    payload.signatory1Status = parsed.data.decision;
    payload.signatory1At = now;
    if (parsed.data.note) payload.signatory1Note = parsed.data.note;
    matched = true;
  }
  if (Number(payload.signatory2Id) === auth.user.id) {
    payload.signatory2Status = parsed.data.decision;
    payload.signatory2At = now;
    if (parsed.data.note) payload.signatory2Note = parsed.data.note;
    matched = true;
  }

  if (!matched) {
    return NextResponse.json({ error: "You are not listed as a signatory on this request." }, { status: 403 });
  }

  let nextStatus = row.status;
  if (parsed.data.decision === "declined") {
    nextStatus = "needs_revision";
  }

  db.prepare(
    `UPDATE form_submissions
     SET payload_json = ?, status = ?, revision_note = CASE WHEN ? != '' THEN ? ELSE revision_note END, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    JSON.stringify(payload),
    nextStatus,
    parsed.data.decision === "declined" ? parsed.data.note || `Declined by ${auth.user.name}` : "",
    parsed.data.decision === "declined" ? parsed.data.note || `Declined by ${auth.user.name}` : "",
    numId
  );

  logActivity(
    auth.user,
    `sign_${parsed.data.decision}`,
    "form",
    row.ref_no,
    `${auth.user.name} ${parsed.data.decision} leave signature for ${row.ref_no}`
  );

  return NextResponse.json({ ok: true, payload, status: nextStatus });
}
