import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireEmployee } from "@/lib/auth";
import { hashPassword, hashSessionToken, verifyPassword } from "@/lib/crypto";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";

const profileSchema = z.object({
  name: z.string().min(2).max(120),
  designation: z.string().max(120).optional().default(""),
  phone: z.string().max(40).optional().default(""),
  credentials: z.string().max(120).optional().default(""),
  current_password: z.string().optional(),
  new_password: z.string().min(4).max(200).optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const parsed = profileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile fields." },
      { status: 400 }
    );
  }

  const db = getDb();
  const row = db
    .prepare("SELECT id, email, name, password_hash, password_plain FROM users WHERE id = ?")
    .get(auth.user.id) as
    | { id: number; email: string | null; name: string; password_hash: string | null; password_plain: string }
    | undefined;

  if (!row) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  let nextHash = row.password_hash;
  let nextPlain = row.password_plain || "";
  if (parsed.data.new_password) {
    if (row.password_hash && !verifyPassword(parsed.data.current_password || "", row.password_hash)) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
    }
    if (!row.password_hash) {
      return NextResponse.json({ error: "Ask an admin to set your initial password." }, { status: 403 });
    }
    nextHash = hashPassword(parsed.data.new_password);
    nextPlain = parsed.data.new_password;
  }

  try {
    db.prepare(
      `UPDATE users SET name = ?, designation = ?, phone = ?, credentials = ?, password_hash = ?, password_plain = ? WHERE id = ?`
    ).run(
      parsed.data.name.trim(),
      parsed.data.designation.trim(),
      parsed.data.phone.trim(),
      parsed.data.credentials.trim(),
      nextHash,
      nextPlain,
      auth.user.id
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("UNIQUE")) {
      return NextResponse.json({ error: "Another account already uses that name." }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }

  if (parsed.data.new_password) {
    const cookieStore = await cookies();
    const currentRaw = cookieStore.get(SESSION_COOKIE)?.value || "";
    const currentHash = currentRaw ? hashSessionToken(currentRaw) : "";
    if (currentHash) {
      db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?").run(auth.user.id, currentHash);
    } else {
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(auth.user.id);
    }
  }

  logActivity(auth.user, "update", "profile", auth.user.id, `Updated profile (${parsed.data.name.trim()})`);
  return NextResponse.json({ ok: true });
}
