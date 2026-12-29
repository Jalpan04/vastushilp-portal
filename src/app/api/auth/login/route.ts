import { NextRequest, NextResponse } from "next/server";
import { attachSessionCookie, clearInternCookie, createSession, type StaffRole } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";
import { verifyPassword } from "@/lib/crypto";
import { loginSchema } from "@/lib/validation";

const LOGIN_WINDOW_MS = 60_000;
const LOGIN_MAX_PER_USER_IP = 10;
const LOGIN_MAX_PER_IP = 30;
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim() || "local";
  return req.headers.get("x-real-ip")?.trim() || "local";
}

function checkBucket(key: string, max: number): boolean {
  const now = Date.now();
  if (loginAttempts.size > 1000) {
    for (const [k, v] of loginAttempts) {
      if (now > v.resetAt) loginAttempts.delete(k);
    }
  }
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return true;
  }
  if (entry.count >= max) return false;
  entry.count += 1;
  return true;
}

function checkLoginLimit(ip: string, identifier: string): boolean {
  const ipOk = checkBucket(`ip:${ip}`, LOGIN_MAX_PER_IP);
  const pairOk = checkBucket(`pair:${ip}:${identifier}`, LOGIN_MAX_PER_USER_IP);
  return ipOk && pairOk;
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  const rawIdentifier =
    parsed.success
      ? (parsed.data.identifier || parsed.data.name || parsed.data.email || "").trim()
      : "";
  if (!parsed.success || !rawIdentifier) {
    return NextResponse.json({ error: "Enter your name and password." }, { status: 400 });
  }

  const identifier = rawIdentifier.toLowerCase();
  const clientIp = getClientIp(req);
  if (!checkLoginLimit(clientIp, identifier)) {
    return NextResponse.json(
      { error: "Too many login attempts. Try again in a minute." },
      { status: 429 }
    );
  }
  const db = getDb();
  const user = db
    .prepare(
      `SELECT id, email, name, designation, phone, credentials, role, password_hash, active
       FROM users
       WHERE LOWER(name) = ?`
    )
    .get(identifier) as
    | {
        id: number;
        email: string | null;
        name: string;
        designation: string;
        phone: string;
        credentials: string;
        role: StaffRole;
        password_hash: string | null;
        active: number;
      }
    | undefined;

  if (!user || !user.active || !verifyPassword(parsed.data.password, user.password_hash)) {
    return NextResponse.json({ error: "Invalid name or password." }, { status: 401 });
  }

  const { token, expiresAt } = createSession(user.id);
  logActivity(user, "login", "user", user.id, `${user.name} signed in (local session)`);

  const res = NextResponse.json({
    user: {
      id: user.id,
      email: user.email || "",
      name: user.name,
      designation: user.designation,
      phone: user.phone,
      credentials: user.credentials,
      role: user.role,
    },
  });
  attachSessionCookie(res, token, expiresAt, req);
  clearInternCookie(res, req);
  return res;
}
