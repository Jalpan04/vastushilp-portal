import { NextRequest, NextResponse } from "next/server";
import { canReviewForms, requireEmployee } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";
import { storage } from "@/lib/storage";
import { formStatusSchema, formSubmissionSchema } from "@/lib/validation";
import { sanitizeRichHtml } from "@/lib/format";

const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

function safeJson(raw: unknown): Record<string, unknown> {
  try {
    const parsed = JSON.parse(String(raw || "{}"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "Invalid submission ID." }, { status: 400 });
  }
  const db = getDb();

  const row = db
    .prepare(
      `SELECT fs.*, u.name as author_name, u.email as author_email
       FROM form_submissions fs
       JOIN users u ON u.id = fs.author_id
       WHERE fs.id = ?`
    )
    .get(numId) as Record<string, unknown> | undefined;

  if (!row) return NextResponse.json({ error: "Submission not found." }, { status: 404 });
  const payload = safeJson(row.payload_json);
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
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "Invalid submission ID." }, { status: 400 });
  }
  const db = getDb();
  const existing = db
    .prepare("SELECT id, ref_no, form_type, author_id, status FROM form_submissions WHERE id = ?")
    .get(numId) as { id: number; ref_no: string; form_type: string; author_id: number; status: string } | undefined;

  if (!existing) return NextResponse.json({ error: "Submission not found." }, { status: 404 });

  const contentType = req.headers.get("content-type") || "";
  const isMultipart = contentType.includes("multipart/form-data");
  const isLocked = existing.status === "approved" || existing.status === "settled";

  // Read request body exactly once to avoid double-consuming req.json()
  let rawJson: unknown = null;
  const uploadedFiles: Array<{ rowIndex: number | null; file: File }> = [];
  if (isMultipart) {
    const fd = await req.formData();
    try {
      rawJson = JSON.parse(String(fd.get("data") || "{}"));
    } catch {
      return NextResponse.json({ error: "Invalid form metadata." }, { status: 400 });
    }
    for (const [key, val] of fd.entries()) {
      if (val instanceof File && val.size > 0) {
        if (val.size > MAX_ATTACHMENT_BYTES) {
          return NextResponse.json({ error: `File "${val.name}" exceeds 25 MB limit.` }, { status: 400 });
        }
        const m = key.match(/^attachment_(\d+)$/);
        uploadedFiles.push({ rowIndex: m ? Number(m[1]) : null, file: val });
      }
    }
  } else {
    rawJson = await req.json().catch(() => null);
  }

  // Author editing an unlocked form (or own MOM that is not approved/settled)
  const canAuthorEdit =
    !isLocked &&
    existing.author_id === auth.user.id &&
    (existing.status === "submitted" || existing.status === "needs_revision" || existing.form_type === "mom");

  // Full-form edit branch (only on unlocked records)
  if (!isLocked && (canAuthorEdit || (isMultipart && canReviewForms(auth.role)))) {
    const parsedSub = formSubmissionSchema.safeParse(rawJson);
    if (parsedSub.success) {
      const nextPayload: Record<string, unknown> = { ...parsedSub.data.payload };
      if (typeof nextPayload.bodyHtml === "string") {
        nextPayload.bodyHtml = sanitizeRichHtml(nextPayload.bodyHtml);
      }
      if (existing.form_type === "leave") {
        // Strip client-supplied signatory approval fields and block self-assignment
        delete nextPayload.signatory1Status;
        delete nextPayload.signatory2Status;
        delete nextPayload.signatory1At;
        delete nextPayload.signatory2At;
        delete nextPayload.signatory1Note;
        delete nextPayload.signatory2Note;
        const s1 = Number(nextPayload.signatory1Id);
        const s2 = Number(nextPayload.signatory2Id);
        if (s1 && s1 !== existing.author_id) nextPayload.signatory1Status = "pending";
        else delete nextPayload.signatory1Id;
        if (s2 && s2 !== existing.author_id) nextPayload.signatory2Status = "pending";
        else delete nextPayload.signatory2Id;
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
    return NextResponse.json({ error: isLocked ? "Approved or settled forms are locked." : "Reviewer permission required." }, { status: 403 });
  }

  const parsed = formStatusSchema.safeParse(rawJson);
  if (!parsed.success) return NextResponse.json({ error: "Invalid status." }, { status: 400 });

  const approveTx = db.transaction(() => {
    const cur = db
      .prepare("SELECT status FROM form_submissions WHERE id = ?")
      .get(numId) as { status: string } | undefined;
    if (!cur) return { ok: false as const, status: 404, error: "Submission not found." };

    // Lock guard: approved forms may only transition to settled; settled forms are terminal
    if (cur.status === "settled") {
      return { ok: false as const, status: 409, error: "Settled submissions cannot be modified." };
    }
    if (cur.status === "approved" && parsed.data.status !== "settled") {
      return { ok: false as const, status: 409, error: "Approved submissions can only be marked settled." };
    }

    db.prepare(
      "UPDATE form_submissions SET status = ?, revision_note = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(parsed.data.status, parsed.data.revision_note, numId);

    // When a leave request is approved, atomically publish its deduplicated dates (capped at 62) onto the public calendar
    if (existing.form_type === "leave" && parsed.data.status === "approved" && cur.status !== "approved") {
      const fullRow = db
        .prepare(
          `SELECT fs.payload_json, u.name AS author_name
           FROM form_submissions fs
           JOIN users u ON u.id = fs.author_id
           WHERE fs.id = ?`
        )
        .get(numId) as { payload_json: string; author_name: string } | undefined;

      if (fullRow) {
        const p = safeJson(fullRow.payload_json);
        const authorName = (fullRow.author_name || "Staff").trim();
        const rawDays = Array.isArray(p.selectedDays)
          ? (p.selectedDays as Array<{ date?: unknown; duration?: unknown }>)
          : [];
        const fallbackStart = typeof p.startDate === "string" ? p.startDate : "";
        const fallbackEnd = typeof p.endDate === "string" ? p.endDate : fallbackStart;

        const seenDates = new Set<string>();
        const entries: Array<{ date: string; duration: string }> = [];
        if (rawDays.length > 0) {
          for (const d of rawDays) {
            if (entries.length >= 62) break;
            const dt = typeof d?.date === "string" ? d.date.trim() : "";
            if (/^\d{4}-\d{2}-\d{2}$/.test(dt) && !seenDates.has(dt)) {
              seenDates.add(dt);
              entries.push({ date: dt, duration: d.duration === "half" ? "half" : "full" });
            }
          }
        } else if (/^\d{4}-\d{2}-\d{2}$/.test(fallbackStart) && /^\d{4}-\d{2}-\d{2}$/.test(fallbackEnd)) {
          const curDate = new Date(`${fallbackStart}T00:00:00Z`);
          const endDate = new Date(`${fallbackEnd}T00:00:00Z`);
          while (curDate <= endDate && entries.length < 62) {
            const iso = curDate.toISOString().slice(0, 10);
            if (!seenDates.has(iso)) {
              seenDates.add(iso);
              entries.push({ date: iso, duration: "full" });
            }
            curDate.setUTCDate(curDate.getUTCDate() + 1);
          }
        }

        const refMarker = `Leave ref: ${existing.ref_no}`;
        const existingCheck = db.prepare("SELECT 1 FROM studio_events WHERE notes = ? LIMIT 1");
        if (!existingCheck.get(refMarker)) {
          const insertEvent = db.prepare(
            `INSERT INTO studio_events (title, event_date, event_time, category, color, visibility, notes, created_by)
             VALUES (?, ?, '', 'Leave', 'black', 'public', ?, ?)`
          );
          for (const entry of entries) {
            const suffix = entry.duration === "half" ? " (Half Day)" : "";
            insertEvent.run(`${authorName} — On Leave${suffix}`, entry.date, refMarker, auth.user.id);
          }
        }
      }
    }

    return { ok: true as const };
  });

  const txResult = approveTx.immediate();
  if (!txResult.ok) {
    return NextResponse.json({ error: txResult.error }, { status: txResult.status });
  }

  logActivity(
    auth.user,
    "status_change",
    "form",
    existing.ref_no,
    `${auth.user.name} set ${existing.ref_no} to ${parsed.data.status}`
  );
  return NextResponse.json({ ok: true });
}
