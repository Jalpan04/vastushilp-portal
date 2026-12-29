import { NextRequest, NextResponse } from "next/server";
import { requireGate, requireRoles } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";
import { storage } from "@/lib/storage";

export async function GET(req: NextRequest) {
  const gate = await requireGate();
  if (!gate.ok) return gate.response;
  const session = gate.session;
  const db = getDb();
  const category = req.nextUrl.searchParams.get("category");
  const includeHistory = req.nextUrl.searchParams.get("history") === "1";
  const q = (req.nextUrl.searchParams.get("q") || "").trim();

  const where: string[] = [];
  const params: unknown[] = [];

  if (category) {
    where.push("f.category = ?");
    params.push(category);
  }
  if (!includeHistory) {
    where.push("f.is_current = 1");
  }
  if (session.role === "guest") {
    where.push("f.visibility = 'guest'");
  }
  if (q) {
    where.push("(f.title LIKE ? OR f.description LIKE ? OR f.subcategory LIKE ? OR f.project_tag LIKE ? OR f.original_name LIKE ?)");
    const like = `%${q}%`;
    params.push(like, like, like, like, like);
  }

  const sql = `
    SELECT f.*
    FROM files f
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY f.is_current DESC, f.created_at DESC
  `;

  const rows = db.prepare(sql).all(...params);
  return NextResponse.json({ files: rows });
}

const ALLOWED_CATEGORIES = new Set([
  "standard", "reference", "lineweight", "software", "visualization",
  "graphics_outreach", "graphics_standards", "graphics_social", "graphics_models", "graphics_publications",
  "quantity", "compliance", "ai_resource", "graphic", "tender", "misc", "handbook", "template", "form_template",
]);

export async function POST(req: NextRequest) {
  const auth = await requireRoles(["admin", "dev"], "Admin or Dev permission required.");
  if (!auth.ok) return auth.response;

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const category = String(formData.get("category") || "standard").trim();
  if (!ALLOWED_CATEGORIES.has(category)) {
    return NextResponse.json({ error: "Invalid file category." }, { status: 400 });
  }
  const subcategory = String(formData.get("subcategory") || "").trim();
  const projectTag = String(formData.get("project_tag") || "General").trim();
  const version = String(formData.get("version") || "1.0").trim();
  const visibility = formData.get("visibility") === "guest" ? "guest" : "employee";
  const supersedesIdRaw = formData.get("supersedes_id");
  const supersedesId = supersedesIdRaw ? Number(supersedesIdRaw) : null;
  if (supersedesId !== null && (!Number.isInteger(supersedesId) || supersedesId <= 0)) {
    return NextResponse.json({ error: "Invalid supersedes_id." }, { status: 400 });
  }

  if (!file || !title) {
    return NextResponse.json({ error: "Provide a title and select a file to upload." }, { status: 400 });
  }
  const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "File exceeds 100 MB limit." }, { status: 400 });
  }

  const db = getDb();
  if (supersedesId) {
    const prevExists = db.prepare("SELECT 1 FROM files WHERE id = ?").get(supersedesId);
    if (!prevExists) {
      return NextResponse.json({ error: "Superseded file not found." }, { status: 404 });
    }
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const saved = storage.saveFile(buffer, file.name, file.type || "application/octet-stream", category);

  let id = 0;
  try {
    const insertTx = db.transaction(() => {
      if (supersedesId) {
        db.prepare("UPDATE files SET is_current = 0 WHERE id = ?").run(supersedesId);
      }
      const info = db
        .prepare(
          `INSERT INTO files (title, description, category, subcategory, project_tag, version, storage_type, storage_key, original_name, mime_type, size_bytes, visibility, is_current, supersedes_id, uploaded_by)
           VALUES (?, ?, ?, ?, ?, ?, 'local', ?, ?, ?, ?, ?, 1, ?, ?)`
        )
        .run(
          title,
          description,
          category,
          subcategory,
          projectTag,
          version,
          saved.storageKey,
          saved.originalName,
          saved.mimeType,
          saved.sizeBytes,
          visibility,
          supersedesId,
          auth.user.id
        );
      return Number(info.lastInsertRowid);
    });
    id = insertTx();
  } catch {
    storage.deleteFile(saved.storageKey);
    return NextResponse.json({ error: "Could not save file record." }, { status: 500 });
  }
  logActivity(
    auth.user,
    supersedesId ? "version_upload" : "upload",
    "file",
    id,
    `Uploaded "${title}" v${version}${supersedesId ? ` (superseded #${supersedesId})` : ""}`
  );
  return NextResponse.json({ file: db.prepare("SELECT * FROM files WHERE id = ?").get(id) }, { status: 201 });
}
