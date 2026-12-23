import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  const db = getDb();
  const isStaff = session.role === "employee" || session.role === "admin";

  const rows = db
    .prepare(
      isStaff
        ? `SELECT category, COUNT(*) as count FROM files WHERE is_current = 1 GROUP BY category`
        : `SELECT category, COUNT(*) as count FROM files WHERE is_current = 1 AND visibility = 'guest' GROUP BY category`
    )
    .all() as Array<{ category: string; count: number }>;

  const counts: Record<string, number> = {};
  for (const r of rows) counts[r.category] = r.count;
  return NextResponse.json({ counts });
}
