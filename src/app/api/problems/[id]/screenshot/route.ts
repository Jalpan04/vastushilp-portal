import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { storage } from "@/lib/storage";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["dev", "admin"], "Developer or Admin permission required.");
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "Invalid report ID." }, { status: 400 });
  }

  const db = getDb();
  const row = db
    .prepare("SELECT screenshot_key, screenshot_mime, screenshot_name FROM problem_reports WHERE id = ?")
    .get(numId) as { screenshot_key?: string; screenshot_mime?: string; screenshot_name?: string } | undefined;

  if (!row || !row.screenshot_key || !storage.exists(row.screenshot_key)) {
    return NextResponse.json({ error: "Screenshot not found." }, { status: 404 });
  }

  const abs = storage.getAbsolutePath(row.screenshot_key);
  const buf = fs.readFileSync(abs);

  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": row.screenshot_mime || "image/png",
      "Content-Disposition": `inline; filename="${(row.screenshot_name || "screenshot.png").replace(/[^a-zA-Z0-9._-]/g, "_")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
