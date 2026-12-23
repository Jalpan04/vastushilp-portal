import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, logActivity } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { hashPassword } from "@/lib/crypto";

const patchSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  designation: z.string().max(120).optional(),
  phone: z.string().max(40).optional(),
  credentials: z.string().max(120).optional(),
  role: z.enum(["employee", "admin"]).optional(),
  active: z.boolean().optional(),
  password: z.string().min(4).max(200).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const userId = Number(id);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid user update payload." }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(userId) as Record<string, unknown> | undefined;
  if (!existing) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const nextPasswordHash = parsed.data.password
    ? hashPassword(parsed.data.password)
    : existing.password_hash;

  db.prepare(
    `UPDATE users
     SET name = ?, designation = ?, phone = ?, credentials = ?, role = ?, active = ?, password_hash = ?
     WHERE id = ?`
  ).run(
    parsed.data.name ?? existing.name,
    parsed.data.designation ?? existing.designation,
    parsed.data.phone ?? existing.phone,
    parsed.data.credentials ?? existing.credentials,
    parsed.data.role ?? existing.role,
    parsed.data.active !== undefined ? (parsed.data.active ? 1 : 0) : existing.active,
    nextPasswordHash,
    userId
  );

  logActivity(auth.user, "update", "user", userId, `Updated user ${existing.email}`);
  const updated = db
    .prepare(
      `SELECT id, email, name, designation, phone, credentials, role, active, last_seen_at, created_at
       FROM users WHERE id = ?`
    )
    .get(userId);
  return NextResponse.json({ user: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const userId = Number(id);
  if (userId === auth.user.id) {
    return NextResponse.json({ error: "Cannot delete your own admin account." }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT id, email FROM users WHERE id = ?")
    .get(userId) as { id: number; email: string } | undefined;
  if (!existing) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  db.prepare("DELETE FROM users WHERE id = ?").run(userId);
  logActivity(auth.user, "delete", "user", userId, `Deleted user ${existing.email}`);
  return NextResponse.json({ ok: true });
}
