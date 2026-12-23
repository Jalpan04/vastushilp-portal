import { NextRequest, NextResponse } from "next/server";
import { getDb, logActivity } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { hashPassword } from "@/lib/crypto";
import { userCreateSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const db = getDb();
  const users = db
    .prepare(
      `SELECT id, email, name, designation, phone, credentials, role, active, last_seen_at, created_at
       FROM users ORDER BY role ASC, name ASC`
    )
    .all();

  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = userCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid user fields." },
      { status: 400 }
    );
  }

  const db = getDb();
  const email = parsed.data.email.trim().toLowerCase();
  const pwHash = parsed.data.password ? hashPassword(parsed.data.password) : null;

  try {
    const info = db
      .prepare(
        `INSERT INTO users (email, name, designation, phone, credentials, role, password_hash)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        email,
        parsed.data.name.trim(),
        parsed.data.designation.trim(),
        parsed.data.phone.trim(),
        parsed.data.credentials.trim(),
        parsed.data.role,
        pwHash
      );

    const id = Number(info.lastInsertRowid);
    logActivity(auth.user, "create", "user", id, `Added user ${email} (${parsed.data.role})`);
    return NextResponse.json({ id, email }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("UNIQUE")) {
      return NextResponse.json({ error: "An account with that email already exists." }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to create user." }, { status: 500 });
  }
}
