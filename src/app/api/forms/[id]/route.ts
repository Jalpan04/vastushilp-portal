import { NextRequest, NextResponse } from "next/server";
import { canReviewForms, requireEmployee } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";
import { storage } from "@/lib/storage";
import { formStatusSchema, formSubmissionSchema } from "@/lib/validation";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const db = getDb();

  const row = db
    .prepare(
      `SELECT fs.*, u.name as author_name, u.email as author_email
       FROM form_submissions fs
       JOIN users u ON u.id = fs.author_id
       WHERE fs.id = ?`
    )
    .get(Number(id)) as Record<string, unknown> | undefined;

  if (!row) return NextResponse.json({ error: "Submission not found." }, { status: 404 });
  const payload = JSON.parse(String(row.payload_json || "{}")) as Record<string, unknown>;
  const isSignatory =
    Number(payload.signatory1Id) === auth.user.id ||
    Number(payload.signatory2Id) === auth.user.id;

  if (row.author_id !== auth.user.id && !canReviewForms(auth.role) && !isSignatory) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const attachments = db
    .prepare("SELECT id, submission_id, row_index, filename, mime_type, size_bytes FROM form_attachments WHERE submission_id = ?")
    .all(row.id);

  return NextResponse.json({
    submission: { ...row, payload, attachments },
  });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const numId = Number(id);
  const db = getDb();
  const existing = db
    .prepare("SELECT id, ref_no, form_type, author_id, status FROM form_submissions WHERE id = ?")
    .get(numId) as { id: number; ref_no: string; form_type: string; author_id: number; status: string } | undefined;

  if (!existing) return NextResponse.json({ error: "Submission not found." }, { status: 404 });

  const contentType = req.headers.get("content-type") || "";

  // Author editing a 'submitted' or 'needs_revision' form, OR updating their own MOM document
  const canAuthorEdit =
    existing.author_id === auth.user.id &&
    (existing.status === "submitted" || existing.status === "needs_revision" || existing.form_type === "mom");

  if (canAuthorEdit || (contentType.includes("multipart/form-data") && canReviewForms(auth.role))) {
    let rawJson: unknown = null;
    const uploadedFiles: Array<{ rowIndex: number | null; file: File }> = [];
    if (contentType.includes("multipart/form-data")) {
      const fd = await req.formData();
      try {
        rawJson = JSON.parse(String(fd.get("data") || "{}"));
      } catch {
        return NextResponse.json({ error: "Invalid form metadata." }, { status: 400 });
      }
      for (const [key, val] of fd.entries()) {
        if (val instanceof File && val.size > 0) {
          const m = key.match(/^attachment_(\d+)$/);
          uploadedFiles.push({ rowIndex: m ? Number(m[1]) : null, file: val });
        }
      }
    } else {
      rawJson = await req.json().catch(() => null);
    }

    const parsedSub = formSubmissionSchema.safeParse(rawJson);
    if (parsedSub.success) {
      const nextPayload: Record<string, unknown> = { ...parsedSub.data.payload };
      if (existing.form_type === "leave") {
        if (nextPayload.signatory1Id) nextPayload.signatory1Status = "pending";
        if (nextPayload.signatory2Id) nextPayload.signatory2Status = "pending";
        delete nextPayload.signatory1At;
        delete nextPayload.signatory2At;
        delete nextPayload.signatory1Note;
        delete nextPayload.signatory2Note;
      }
      db.prepare(
        `UPDATE form_submissions
         SET title = ?, project_name = ?, payload_json = ?, total_amount = ?, status = 'submitted', updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        parsedSub.data.title,
        parsedSub.data.project_name,
        JSON.stringify(nextPayload),
        parsedSub.data.total_amount,
        numId
      );

      for (const up of uploadedFiles) {
        const buf = Buffer.from(await up.file.arrayBuffer());
        const saved = storage.saveFile(buf, up.file.name, up.file.type || "application/octet-stream", "attachments");
        db.prepare(
          `INSERT INTO form_attachments (submission_id, row_index, filename, storage_key, mime_type, size_bytes)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(numId, up.rowIndex, saved.originalName, saved.storageKey, saved.mimeType, saved.sizeBytes);
      }

      logActivity(auth.user, "resubmit", "form", existing.ref_no, `Resubmitted ${existing.ref_no}`);
      return NextResponse.json({ ok: true, submission: { id: numId, ref_no: existing.ref_no } });
    }
  }

  // Reviewer status update (Admin, Studio Lead, Accounts)
  if (!canReviewForms(auth.role)) {
    return NextResponse.json({ error: "Reviewer permission required." }, { status: 403 });
  }

  const parsed = formStatusSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid status." }, { status: 400 });

  db.prepare(
    "UPDATE form_submissions SET status = ?, revision_note = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(parsed.data.status, parsed.data.revision_note, numId);

  logActivity(auth.user, "status_change", "form", existing.ref_no, `Set ${existing.ref_no} to ${parsed.data.status}`);
  return NextResponse.json({ ok: true });
}
