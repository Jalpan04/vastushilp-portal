import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireEmployee } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";
import { storage } from "@/lib/storage";

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const MAX_CV_DOCX_BYTES = 15 * 1024 * 1024;

const periodEntrySchema = z.object({
  id: z.string().max(64),
  period: z.string().max(80),
  details: z.string().max(400),
});

const projectEntrySchema = z.union([
  z.object({
    id: z.string().max(64),
    year: z.string().max(40),
    category: z.string().max(120),
    project: z.string().max(240),
  }),
  z.string().max(240),
]);

const cvSchema = z.object({
  name: z.string().max(160),
  firm: z.string().max(160),
  profession: z.string().max(200),
  dob: z.string().max(40),
  nationality: z.string().max(80),
  yearsExperience: z.string().max(40),
  email: z.string().max(160),
  mobile: z.string().max(60),
  education: z.array(periodEntrySchema).max(20),
  employment: z.array(periodEntrySchema).max(30),
  memberships: z.array(z.string().max(240)).max(20),
  projects: z.array(projectEntrySchema).max(40),
  bio: z.string().max(4000),
});

export async function GET(req: NextRequest) {
  const allParam = req.nextUrl.searchParams.get("all") === "1";
  const db = getDb();

  if (allParam) {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const rows = db
      .prepare(
        `SELECT c.user_id, c.data_json, c.docx_storage_key, c.docx_filename, c.docx_size_bytes, c.updated_at,
                u.name, COALESCE(u.email, '') AS email, u.designation
         FROM employee_cvs c
         JOIN users u ON u.id = c.user_id
         ORDER BY c.updated_at DESC`
      )
      .all() as Array<{
      user_id: number;
      data_json: string;
      docx_storage_key: string;
      docx_filename: string;
      docx_size_bytes: number;
      updated_at: string;
      name: string;
      email: string;
      designation: string;
    }>;
    return NextResponse.json({
      cvs: rows.map((r) => {
        let data: unknown = {};
        try {
          data = JSON.parse(r.data_json || "{}");
        } catch {
          data = {};
        }
        return {
          user_id: r.user_id,
          name: r.name,
          email: r.email,
          designation: r.designation,
          updated_at: r.updated_at,
          has_docx: Boolean(r.docx_storage_key),
          docx_filename: r.docx_filename || "",
          docx_size_bytes: r.docx_size_bytes || 0,
          data,
        };
      }),
    });
  }

  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const row = db
    .prepare("SELECT data_json, docx_filename, updated_at FROM employee_cvs WHERE user_id = ?")
    .get(auth.user.id) as { data_json: string; docx_filename: string; updated_at: string } | undefined;

  if (!row) {
    return NextResponse.json({ cv: null, updated_at: null, docx_filename: "" });
  }

  try {
    return NextResponse.json({
      cv: JSON.parse(row.data_json),
      updated_at: row.updated_at,
      docx_filename: row.docx_filename || "",
    });
  } catch {
    return NextResponse.json({ cv: null, updated_at: null, docx_filename: "" });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const contentType = req.headers.get("content-type") || "";
  let rawData: unknown = null;
  let docxFile: File | null = null;

  if (contentType.includes("multipart/form-data")) {
    const fd = await req.formData();
    try {
      rawData = JSON.parse(String(fd.get("data") || "{}"));
    } catch {
      return NextResponse.json({ error: "Invalid CV JSON payload." }, { status: 400 });
    }
    const maybeFile = fd.get("docx");
    if (maybeFile instanceof File && maybeFile.size > 0) {
      if (maybeFile.size > MAX_CV_DOCX_BYTES) {
        return NextResponse.json({ error: "CV Word document exceeds 15 MB limit." }, { status: 400 });
      }
      docxFile = maybeFile;
    }
  } else {
    rawData = await req.json().catch(() => null);
  }

  const parsed = cvSchema.safeParse(rawData);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid CV fields." },
      { status: 400 }
    );
  }

  const db = getDb();
  const json = JSON.stringify(parsed.data);

  let savedKey = "";
  let savedName = "";
  let savedSize = 0;
  let prevKey = "";

  if (docxFile) {
    const lowerDocx = (docxFile.name || "").toLowerCase();
    if (!lowerDocx.endsWith(".docx")) {
      return NextResponse.json({ error: "CV file must be a .docx Word document." }, { status: 400 });
    }
    const buf = Buffer.from(await docxFile.arrayBuffer());
    const isZip = buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07);
    if (!isZip) {
      return NextResponse.json({ error: "Uploaded CV is not a valid .docx archive." }, { status: 400 });
    }
    const prev = db
      .prepare("SELECT docx_storage_key FROM employee_cvs WHERE user_id = ?")
      .get(auth.user.id) as { docx_storage_key?: string } | undefined;
    prevKey = prev?.docx_storage_key || "";

    const meta = storage.saveFile(buf, docxFile.name || "VSS_CV.docx", DOCX_MIME, "cv");
    savedKey = meta.storageKey;
    savedName = meta.originalName;
    savedSize = meta.sizeBytes;
  }

  try {
    if (docxFile) {
      db.prepare(
        `INSERT INTO employee_cvs (user_id, data_json, docx_storage_key, docx_filename, docx_size_bytes, updated_at)
         VALUES (?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT(user_id) DO UPDATE SET
           data_json = excluded.data_json,
           docx_storage_key = excluded.docx_storage_key,
           docx_filename = excluded.docx_filename,
           docx_size_bytes = excluded.docx_size_bytes,
           updated_at = datetime('now')`
      ).run(auth.user.id, json, savedKey, savedName, savedSize);
      if (prevKey && prevKey !== savedKey) {
        storage.deleteFile(prevKey);
      }
    } else {
      db.prepare(
        `INSERT INTO employee_cvs (user_id, data_json, updated_at)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(user_id) DO UPDATE SET data_json = excluded.data_json, updated_at = datetime('now')`
      ).run(auth.user.id, json);
    }
  } catch (err) {
    if (savedKey) storage.deleteFile(savedKey);
    throw err;
  }

  const saved = db
    .prepare("SELECT updated_at, docx_filename FROM employee_cvs WHERE user_id = ?")
    .get(auth.user.id) as { updated_at: string; docx_filename: string } | undefined;

  logActivity(
    auth.user,
    docxFile ? "cv_send" : "cv_save",
    "cv",
    auth.user.id,
    docxFile
      ? `${auth.user.name} sent studio CV as Word (${savedName})`
      : `Updated studio CV (${parsed.data.name || auth.user.name})`
  );

  return NextResponse.json({
    ok: true,
    updated_at: saved?.updated_at || new Date().toISOString(),
    docx_filename: saved?.docx_filename || "",
  });
}
