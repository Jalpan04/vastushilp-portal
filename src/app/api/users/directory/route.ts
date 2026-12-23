import { NextResponse } from "next/server";
import { requireEmployee } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const db = getDb();
  const users = db
    .prepare(
      `SELECT id, name, email, designation, credentials
       FROM users
       WHERE active = 1 AND id != ?
       ORDER BY name ASC`
    )
    .all(auth.user.id);

  return NextResponse.json({ users });
}
