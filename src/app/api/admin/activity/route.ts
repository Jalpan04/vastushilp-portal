import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { canReviewForms, requireEmployee } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const scope = req.nextUrl.searchParams.get("scope") || "all";
  const limitParam = Number(req.nextUrl.searchParams.get("limit") || 120);
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(1, Math.floor(limitParam)), 500) : 120;

  const db = getDb();

  if (scope === "approvals") {
    if (!canReviewForms(auth.role)) {
      return NextResponse.json({ error: "Reviewer permission required." }, { status: 403 });
    }
    const logs = db
      .prepare(
        `SELECT * FROM activity_log
         WHERE action IN ('status_change', 'sign_approved', 'sign_declined')
         ORDER BY id DESC
         LIMIT ?`
      )
      .all(limit);
    return NextResponse.json({ logs });
  }

  if (auth.role !== "admin") {
    return NextResponse.json({ error: "Admin permission required." }, { status: 403 });
  }

  const logs = db
    .prepare("SELECT * FROM activity_log ORDER BY id DESC LIMIT ?")
    .all(limit);

  return NextResponse.json({ logs });
}
