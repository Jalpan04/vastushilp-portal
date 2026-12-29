import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { requireEmployee } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { storage } from "@/lib/storage";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const { userId } = await params;
  const targetId = Number(userId);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
  }

  if (auth.role !== "admin" && auth.user.id !== targetId) {
    return NextResponse.json({ error: "Admin permission required." }, { status: 403 });
  }

  const db = getDb();
  const row = db
    .prepare("SELECT docx_storage_key, docx_filename FROM employee_cvs WHERE user_id = ?")
    .get(targetId) as { docx_storage_key?: string; docx_filename?: string } | undefined;

  if (!row || !row.docx_storage_key || !storage.exists(row.docx_storage_key)) {
    return NextResponse.json({ error: "Word CV not found." }, { status: 404 });
  }

  const abs = storage.getAbsolutePath(row.docx_storage_key);
  const buf = fs.readFileSync(abs);
  const filename = (row.docx_filename || "VSS_CV.docx").replace(/[^a-zA-Z0-9._-]/g, "_");

  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(buf.length),
      "Cache-Control": "no-store",
    },
  });
}
