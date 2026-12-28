import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  const db = getDb();

  const pages =
    session.role === "guest"
      ? db
          .prepare(
            `SELECT slug, title, version, visibility, updated_at
             FROM pages
             WHERE visibility = 'guest'
             ORDER BY title ASC`
          )
          .all()
      : db
          .prepare(
            `SELECT slug, title, version, visibility, updated_at
             FROM pages
             ORDER BY title ASC`
          )
          .all();

  return NextResponse.json({ pages });
}
