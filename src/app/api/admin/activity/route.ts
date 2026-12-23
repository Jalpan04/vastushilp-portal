import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const limitParam = Number(req.nextUrl.searchParams.get("limit") || 120);
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(1, limitParam), 500) : 120;

  const db = getDb();
  const logs = db
    .prepare("SELECT * FROM activity_log ORDER BY id DESC LIMIT ?")
    .all(limit);

  return NextResponse.json({ logs });
}
