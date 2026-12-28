import fs from "node:fs";
import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";
import { canReviewForms, requireEmployee } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { storage } from "@/lib/storage";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const db = getDb();

  const att = db
    .prepare(
      `SELECT fa.*, fs.author_id
       FROM form_attachments fa
       JOIN form_submissions fs ON fs.id = fa.submission_id
       WHERE fa.id = ?`
    )
    .get(Number(id)) as
    | { filename: string; storage_key: string; mime_type: string; author_id: number }
    | undefined;

  if (!att) return NextResponse.json({ error: "Attachment not found." }, { status: 404 });
  if (att.author_id !== auth.user.id && !canReviewForms(auth.role)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  if (!storage.exists(att.storage_key)) {
    return NextResponse.json({ error: "File missing on disk." }, { status: 404 });
  }

  const abs = storage.getAbsolutePath(att.storage_key);
  const stat = fs.statSync(abs);
  const stream = fs.createReadStream(abs);
  return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
    headers: {
      "Content-Length": String(stat.size),
      "Content-Type": att.mime_type || "application/octet-stream",
      "Content-Disposition": `inline; filename="${encodeURIComponent(att.filename)}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
