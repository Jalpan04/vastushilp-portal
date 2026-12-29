import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireEmployee } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";

const signSchema = z.object({
  decision: z.enum(["approved", "declined"]),
  note: z.string().max(400).optional().default(""),
});

function safeJson(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "Invalid leave request ID." }, { status: 400 });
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

  const db = getDb();
  const signTx = db.transaction(() => {
    const row = db
      .prepare("SELECT id, ref_no, form_type, author_id, payload_json, status FROM form_submissions WHERE id = ?")
      .get(numId) as
      | { id: number; ref_no: string; form_type: string; author_id: number; payload_json: string; status: string }
      | undefined;

    if (!row || row.form_type !== "leave") {
      return { ok: false as const, status: 404, error: "Leave request not found." };
    }
    if (row.author_id === auth.user.id) {
      return { ok: false as const, status: 403, error: "You cannot sign your own leave request." };
    }
    if (row.status === "approved" || row.status === "settled") {
      return { ok: false as const, status: 409, error: "This leave request is already finalized." };
    }
    if (row.status === "needs_revision") {
      return { ok: false as const, status: 409, error: "This leave request needs revision before signing." };
    }

    const payload = safeJson(row.payload_json);
    const now = new Date().toISOString();
    let matched = false;

    if (Number(payload.signatory1Id) === auth.user.id) {
      if (payload.signatory1Status === "pending") {
        payload.signatory1Status = parsed.data.decision;
        payload.signatory1At = now;
        if (parsed.data.note) payload.signatory1Note = parsed.data.note;
        matched = true;
      } else {
        return { ok: false as const, status: 409, error: "You have already recorded your decision for this slot." };
      }
    }
    if (Number(payload.signatory2Id) === auth.user.id) {
      if (payload.signatory2Status === "pending") {
        payload.signatory2Status = parsed.data.decision;
        payload.signatory2At = now;
        if (parsed.data.note) payload.signatory2Note = parsed.data.note;
        matched = true;
      } else if (!matched) {
        return { ok: false as const, status: 409, error: "You have already recorded your decision for this slot." };
      }
    }

    if (!matched) {
      return { ok: false as const, status: 403, error: "You are not listed as a signatory on this request." };
    }

    const nextStatus = parsed.data.decision === "declined" ? "needs_revision" : row.status;
    const revNote = parsed.data.decision === "declined" ? parsed.data.note || `Declined by ${auth.user.name}` : "";

    db.prepare(
      `UPDATE form_submissions
       SET payload_json = ?, status = ?, revision_note = CASE WHEN ? != '' THEN ? ELSE revision_note END, updated_at = datetime('now')
       WHERE id = ?`
    ).run(JSON.stringify(payload), nextStatus, revNote, revNote, numId);

    return { ok: true as const, refNo: row.ref_no, payload, status: nextStatus };
  });

  const result = signTx.immediate();
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  logActivity(
    auth.user,
    `sign_${parsed.data.decision}`,
    "form",
    result.refNo,
    `${auth.user.name} ${parsed.data.decision} leave signature for ${result.refNo}`
  );

  return NextResponse.json({ ok: true, payload: result.payload, status: result.status });
}
