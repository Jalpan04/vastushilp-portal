import { NextRequest, NextResponse } from "next/server";
import { canReviewForms, requireEmployee } from "@/lib/auth";
import { allocateNextFormRef } from "@/lib/sequences";
import { getDb, logActivity } from "@/lib/db";
import { storage } from "@/lib/storage";
import { formSubmissionSchema } from "@/lib/validation";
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

export async function GET(req: NextRequest) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const db = getDb();
  const formType = req.nextUrl.searchParams.get("type");
  const status = req.nextUrl.searchParams.get("status");
  const project = (req.nextUrl.searchParams.get("project") || "").trim();
  const pendingSign = req.nextUrl.searchParams.get("pending_sign") === "1";
  const signedByMe = req.nextUrl.searchParams.get("signed_by_me") === "1";
  const all = req.nextUrl.searchParams.get("all") === "1" && canReviewForms(auth.role);

  if (signedByMe) {
    const leaveRows = db
      .prepare(
        `SELECT fs.*, u.name as author_name, u.email as author_email
         FROM form_submissions fs
         JOIN users u ON u.id = fs.author_id
         WHERE fs.form_type = 'leave'
         ORDER BY fs.updated_at DESC`
      )
      .all() as Array<Record<string, unknown>>;

    const history = leaveRows
      .map((r) => {
        const p = safeJson(r.payload_json);
        const s1Match =
          Number(p.signatory1Id) === auth.user.id &&
          (p.signatory1Status === "approved" || p.signatory1Status === "declined");
        const s2Match =
          Number(p.signatory2Id) === auth.user.id &&
          (p.signatory2Status === "approved" || p.signatory2Status === "declined");
        if (!s1Match && !s2Match) return null;
        const myDecision = String(s1Match ? p.signatory1Status : p.signatory2Status);
        const mySignedAt = String((s1Match ? p.signatory1At : p.signatory2At) || r.updated_at || "");
        return {
          ...r,
          payload: p,
          attachments: [],
          my_decision: myDecision,
          my_signed_at: mySignedAt,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.my_signed_at.localeCompare(a.my_signed_at));

    return NextResponse.json({ submissions: history });
  }

  if (pendingSign) {
    const leaveRows = db
      .prepare(
        `SELECT fs.*, u.name as author_name, u.email as author_email
         FROM form_submissions fs
         JOIN users u ON u.id = fs.author_id
         WHERE fs.form_type = 'leave' AND fs.status IN ('submitted', 'under_review')
         ORDER BY fs.submitted_at DESC`
      )
      .all() as Array<Record<string, unknown>>;

    const matching = leaveRows
      .map((r) => ({
        ...r,
        payload: safeJson(r.payload_json),
        attachments: [],
      }))
      .filter((r) => {
        const p = r.payload;
        const s1 = Number(p.signatory1Id) === auth.user.id && p.signatory1Status === "pending";
        const s2 = Number(p.signatory2Id) === auth.user.id && p.signatory2Status === "pending";
        return s1 || s2;
      });

    return NextResponse.json({ submissions: matching });
  }

  const where: string[] = [];
  const params: unknown[] = [];

  if (!all) {
    where.push("fs.author_id = ?");
    params.push(auth.user.id);
  }
  if (formType) {
    where.push("fs.form_type = ?");
    params.push(formType);
  }
  if (status) {
    where.push("fs.status = ?");
    params.push(status);
  }
  if (project) {
    where.push("(fs.project_name LIKE ? OR fs.title LIKE ? OR fs.ref_no LIKE ?)");
    const like = `%${project}%`;
    params.push(like, like, like);
  }

  const rows = db
    .prepare(
      `SELECT fs.*, u.name as author_name, u.email as author_email
       FROM form_submissions fs
       JOIN users u ON u.id = fs.author_id
       ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
       ORDER BY fs.submitted_at DESC`
    )
    .all(...params) as Array<Record<string, unknown>>;

  const attMap = new Map<number, Array<Record<string, unknown>>>();
  if (rows.length > 0) {
    const ids = rows.map((r) => Number(r.id));
    const placeholders = ids.map(() => "?").join(",");
    const atts = db
      .prepare(
        `SELECT id, submission_id, row_index, filename, mime_type, size_bytes
         FROM form_attachments
         WHERE submission_id IN (${placeholders})`
      )
      .all(...ids) as Array<Record<string, unknown>>;
    for (const a of atts) {
      const sid = Number(a.submission_id);
      const list = attMap.get(sid) || [];
      list.push(a);
      attMap.set(sid, list);
    }
  }
  const enriched = rows.map((r) => ({
    ...r,
    payload: safeJson(r.payload_json),
    attachments: attMap.get(Number(r.id)) || [],
  }));

  return NextResponse.json({ submissions: enriched });
}

export async function POST(req: NextRequest) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const contentType = req.headers.get("content-type") || "";
  let rawJson: unknown = null;
  const uploadedFiles: Array<{ rowIndex: number | null; file: File }> = [];

  if (contentType.includes("multipart/form-data")) {
    const fd = await req.formData();
    const meta = String(fd.get("data") || "{}");
    try {
      rawJson = JSON.parse(meta);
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

  const parsed = formSubmissionSchema.safeParse(rawJson);
  if (!parsed.success) {
    return NextResponse.json({ error: "Complete required form fields before submitting." }, { status: 400 });
  }

  // Strip client-supplied leave signature approvals and block self-assignment
  const cleanPayload: Record<string, unknown> = { ...parsed.data.payload };
  if (typeof cleanPayload.bodyHtml === "string") {
    cleanPayload.bodyHtml = sanitizeRichHtml(cleanPayload.bodyHtml);
  }
  if (parsed.data.form_type === "leave") {
    delete cleanPayload.signatory1Status;
    delete cleanPayload.signatory2Status;
    delete cleanPayload.signatory1At;
    delete cleanPayload.signatory2At;
    delete cleanPayload.signatory1Note;
    delete cleanPayload.signatory2Note;
    const s1 = Number(cleanPayload.signatory1Id);
    const s2 = Number(cleanPayload.signatory2Id);
    if (s1 && s1 !== auth.user.id) cleanPayload.signatory1Status = "pending";
    else delete cleanPayload.signatory1Id;
    if (s2 && s2 !== auth.user.id) cleanPayload.signatory2Status = "pending";
    else delete cleanPayload.signatory2Id;
  }

  const db = getDb();
  const year = new Date().getFullYear();

  const createTx = db.transaction(() => {
    const refNo = allocateNextFormRef(db, parsed.data.form_type, year);
    const info = db
      .prepare(
        `INSERT INTO form_submissions (ref_no, form_type, title, project_name, author_id, payload_json, total_amount)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        refNo,
        parsed.data.form_type,
        parsed.data.title,
        parsed.data.project_name,
        auth.user.id,
        JSON.stringify(cleanPayload),
        parsed.data.total_amount
      );
    return { submissionId: Number(info.lastInsertRowid), refNo };
  });

  const { submissionId, refNo } = createTx.immediate();
  const insertAtt = db.prepare(
    `INSERT INTO form_attachments (submission_id, row_index, filename, storage_key, mime_type, size_bytes)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  for (const item of uploadedFiles) {
    const buf = Buffer.from(await item.file.arrayBuffer());
    const saved = storage.saveFile(buf, item.file.name, item.file.type || "application/octet-stream", "forms");
    insertAtt.run(submissionId, item.rowIndex, saved.originalName, saved.storageKey, saved.mimeType, saved.sizeBytes);
  }

  logActivity(auth.user, "submit", "form", refNo, `Submitted ${parsed.data.form_type}: ${parsed.data.title} (${refNo})`);
  return NextResponse.json({ id: submissionId, ref_no: refNo }, { status: 201 });
}
