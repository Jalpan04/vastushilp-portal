import { NextRequest, NextResponse } from "next/server";
import { requireEmployee, requireRoles } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";
import { storage } from "@/lib/storage";

const MAX_SCREENSHOT_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

export async function GET() {
  const auth = await requireRoles(["dev", "admin"], "Developer or Admin permission required.");
  if (!auth.ok) return auth.response;

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, user_id, author_name, route, description, screenshot_key, screenshot_name, screenshot_mime, status, created_at
       FROM problem_reports
       ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, id DESC
       LIMIT 200`
    )
    .all() as Array<Record<string, unknown>>;

  return NextResponse.json({
    problems: rows.map((r) => ({
      id: r.id,
      user_id: r.user_id,
      author_name: r.author_name,
      route: r.route,
      description: r.description,
      has_screenshot: Boolean(r.screenshot_key),
      screenshot_name: r.screenshot_name || "",
      status: r.status,
      created_at: r.created_at,
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const fd = await req.formData().catch(() => null);
  if (!fd) {
    return NextResponse.json({ error: "Invalid form submission." }, { status: 400 });
  }

  const description = String(fd.get("description") || "").trim();
  const route = String(fd.get("route") || "/").trim().slice(0, 200);
  if (!description) {
    return NextResponse.json({ error: "Please describe the problem." }, { status: 400 });
  }
  if (description.length > 2000) {
    return NextResponse.json({ error: "Description is too long (max 2000 characters)." }, { status: 400 });
  }

  let savedKey = "";
  let savedName = "";
  let savedMime = "";
  const maybeFile = fd.get("screenshot");
  if (maybeFile instanceof File && maybeFile.size > 0) {
    if (maybeFile.size > MAX_SCREENSHOT_BYTES) {
      return NextResponse.json({ error: "Screenshot exceeds 10 MB limit." }, { status: 400 });
    }
    const mime = (maybeFile.type || "").toLowerCase();
    if (!ALLOWED_IMAGE_TYPES.has(mime)) {
      return NextResponse.json({ error: "Only image screenshots (PNG, JPG, WebP, GIF) are allowed." }, { status: 400 });
    }
    const buf = Buffer.from(await maybeFile.arrayBuffer());
    const isPng = buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const isJpg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isGif = buf.length >= 6 && buf.subarray(0, 4).toString("ascii") === "GIF8";
    const isWebp = buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
    if (!isPng && !isJpg && !isGif && !isWebp) {
      return NextResponse.json({ error: "Uploaded file is not a valid image." }, { status: 400 });
    }
    const meta = storage.saveFile(buf, maybeFile.name || "screenshot.png", mime, "problems");
    savedKey = meta.storageKey;
    savedName = meta.originalName;
    savedMime = meta.mimeType;
  }

  const db = getDb();
  let id = 0;
  try {
    const info = db
      .prepare(
        `INSERT INTO problem_reports (user_id, author_name, route, description, screenshot_key, screenshot_name, screenshot_mime, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'open')`
      )
      .run(auth.user.id, auth.user.name, route, description, savedKey, savedName, savedMime);
    id = Number(info.lastInsertRowid);
  } catch (err) {
    if (savedKey) storage.deleteFile(savedKey);
    throw err;
  }
  logActivity(auth.user, "problem_report", "problem", id, `${auth.user.name} reported a problem on ${route}`);
  return NextResponse.json({ ok: true, id }, { status: 201 });
}
