import { NextRequest, NextResponse } from "next/server";
import { attachSessionCookie, createSession } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";
import { verifyPassword } from "@/lib/crypto";
import { loginSchema } from "@/lib/validation";

const LOGIN_WINDOW_MS = 60_000;
const LOGIN_MAX_ATTEMPTS = 10;
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkLoginLimit(key: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return true;
  }
  if (entry.count >= LOGIN_MAX_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid studio email and password." }, { status: 400 });
  }

  const email = parsed.data.email.trim().toLowerCase();
  const ip = (req.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
  if (!checkLoginLimit(`${ip}:${email}`)) {
    return NextResponse.json(
      { error: "Too many login attempts. Try again in a minute." },
      { status: 429 }
    );
  }
  const db = getDb();
  const user = db
    .prepare(
      "SELECT id, email, name, designation, phone, credentials, role, password_hash, active FROM users WHERE email = ?"
    )
    .get(email) as
    | {
        id: number;
        email: string;
        name: string;
        designation: string;
        phone: string;
        credentials: string;
        role: "employee" | "admin";
        password_hash: string | null;
        active: number;
      }
    | undefined;

  if (!user || !user.active || !verifyPassword(parsed.data.password, user.password_hash)) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  const { token, expiresAt } = createSession(user.id);
  logActivity(user, "login", "user", user.id, `${user.email} signed in (local session)`);

  const res = NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      designation: user.designation,
      phone: user.phone,
      credentials: user.credentials,
      role: user.role,
    },
  });
  attachSessionCookie(res, token, expiresAt, req);
  return res;
}
