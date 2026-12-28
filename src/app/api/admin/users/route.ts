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
      `SELECT id, COALESCE(email, '') AS email, name, designation, phone, credentials, role, password_plain, active, last_seen_at, created_at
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
  const name = parsed.data.name.trim();
  const rawEmail = (parsed.data.email || "").trim().toLowerCase();
  const email = rawEmail || null;
  const plainPassword = (parsed.data.password || "").trim() || "1234";
  const pwHash = hashPassword(plainPassword);

  try {
    const info = db
      .prepare(
        `INSERT INTO users (email, name, designation, phone, credentials, role, password_hash, password_plain)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        email,
        name,
        parsed.data.designation.trim(),
        parsed.data.phone.trim(),
        parsed.data.credentials.trim(),
        parsed.data.role,
        pwHash,
        plainPassword
      );

    const id = Number(info.lastInsertRowid);
    logActivity(auth.user, "create", "user", id, `Added user ${name} (${parsed.data.role})`);
    return NextResponse.json({ id, name, email: email || "" }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("UNIQUE")) {
      return NextResponse.json({ error: "An account with that name or email already exists." }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to create user." }, { status: 500 });
  }
}
