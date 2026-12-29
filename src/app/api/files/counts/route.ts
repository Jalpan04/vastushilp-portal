import { NextResponse } from "next/server";
import { requireGate } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const gate = await requireGate();
  if (!gate.ok) return gate.response;
  const session = gate.session;
  const db = getDb();
  const isStaff = Boolean(session.user);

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
