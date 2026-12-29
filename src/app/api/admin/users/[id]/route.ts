import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, logActivity } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { hashPassword } from "@/lib/crypto";

import { STAFF_ROLE_VALUES } from "@/lib/validation";

const patchSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(180).optional().or(z.literal("")),
  designation: z.string().max(120).optional(),
  phone: z.string().max(40).optional(),
  credentials: z.string().max(120).optional(),
  role: z.enum(STAFF_ROLE_VALUES).optional(),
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
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid user update payload." },
      { status: 400 }
    );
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
  const nextPasswordPlain = parsed.data.password
    ? parsed.data.password
    : String(existing.password_plain || "");
  const nextEmail =
    parsed.data.email !== undefined
      ? parsed.data.email.trim().toLowerCase() || null
      : existing.email;

  const nextRole = parsed.data.role ?? String(existing.role);
  const nextActive = parsed.data.active !== undefined ? (parsed.data.active ? 1 : 0) : Number(existing.active);

  // Prevent locking out the last active admin
  if (existing.role === "admin" && Number(existing.active) === 1 && (nextRole !== "admin" || nextActive !== 1)) {
    const adminCount = (
      db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin' AND active = 1").get() as { c: number }
    ).c;
    if (adminCount <= 1) {
      return NextResponse.json({ error: "Cannot demote or deactivate the last active admin." }, { status: 400 });
    }
  }

  try {
    db.prepare(
      `UPDATE users
       SET name = ?, email = ?, designation = ?, phone = ?, credentials = ?, role = ?, active = ?, password_hash = ?, password_plain = ?
       WHERE id = ?`
    ).run(
      parsed.data.name ?? existing.name,
      nextEmail,
      parsed.data.designation ?? existing.designation,
      parsed.data.phone ?? existing.phone,
      parsed.data.credentials ?? existing.credentials,
      nextRole,
      nextActive,
      nextPasswordHash,
      nextPasswordPlain,
      userId
    );
    // Revoke existing sessions when password is changed, role changes, or account is deactivated
    const roleChanged = nextRole !== existing.role;
    if (parsed.data.password || roleChanged || nextActive === 0) {
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("UNIQUE")) {
      return NextResponse.json({ error: "Another account already uses that name or email." }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to update user." }, { status: 500 });
  }

  logActivity(auth.user, "update", "user", userId, `Updated user ${parsed.data.name ?? existing.name}`);
  const updated = db
    .prepare(
      `SELECT id, COALESCE(email, '') AS email, name, designation, phone, credentials, role, password_plain, active, last_seen_at, created_at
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
    .prepare("SELECT id, name, email, role, active FROM users WHERE id = ?")
    .get(userId) as { id: number; name: string; email: string | null; role: string; active: number } | undefined;
  if (!existing) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }
  if (existing.role === "admin" && existing.active === 1) {
    const adminCount = (
      db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin' AND active = 1").get() as { c: number }
    ).c;
    if (adminCount <= 1) {
      return NextResponse.json({ error: "Cannot delete the last active admin." }, { status: 400 });
    }
  }

  db.prepare("DELETE FROM users WHERE id = ?").run(userId);
  logActivity(auth.user, "delete", "user", userId, `Deleted user ${existing.name || existing.email || userId}`);
  return NextResponse.json({ ok: true });
}
