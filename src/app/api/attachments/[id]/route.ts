import fs from "node:fs";
import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";
import { canReviewForms, requireEmployee } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { storage } from "@/lib/storage";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "Invalid attachment ID." }, { status: 400 });
  }
  const db = getDb();

  const att = db
    .prepare(
      `SELECT fa.*, fs.author_id, fs.payload_json
       FROM form_attachments fa
       JOIN form_submissions fs ON fs.id = fa.submission_id
       WHERE fa.id = ?`
    )
    .get(numId) as
    | { filename: string; storage_key: string; mime_type: string; author_id: number; payload_json: string }
    | undefined;

  if (!att) return NextResponse.json({ error: "Attachment not found." }, { status: 404 });
  let isSignatory = false;
  try {
    const p = JSON.parse(att.payload_json || "{}") as Record<string, unknown>;
    isSignatory = Number(p.signatory1Id) === auth.user.id || Number(p.signatory2Id) === auth.user.id;
  } catch {
    isSignatory = false;
  }
  if (att.author_id !== auth.user.id && !canReviewForms(auth.role) && !isSignatory) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  if (!storage.exists(att.storage_key)) {
    return NextResponse.json({ error: "File missing on disk." }, { status: 404 });
  }

  const abs = storage.getAbsolutePath(att.storage_key);
  const stat = fs.statSync(abs);
  const mime = att.mime_type || "application/octet-stream";
  const isHtml = /text\/html|application\/xhtml/i.test(mime) || /\.(html?|xhtml)$/i.test(att.filename);
  const isSvg = /image\/svg/i.test(mime) || /\.svg$/i.test(att.filename);

  const headers: Record<string, string> = {
    "Content-Length": String(stat.size),
    "Content-Type": isHtml ? "application/octet-stream" : mime,
    "Content-Disposition": `${isHtml ? "attachment" : "inline"}; filename="${encodeURIComponent(att.filename)}"`,
    "X-Content-Type-Options": "nosniff",
  };
  if (isSvg) {
    headers["Content-Security-Policy"] = "default-src 'none'; sandbox";
  }

  const stream = fs.createReadStream(abs);
  req.signal.addEventListener("abort", () => stream.destroy(), { once: true });
  return new NextResponse(Readable.toWeb(stream) as ReadableStream, { headers });
}
