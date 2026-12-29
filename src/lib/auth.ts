import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "./db";
import { hashSessionToken } from "./crypto";
import {
  canPostPublicCalendar,
  canReviewForms,
  hasConsoleAccess,
  INTERN_COOKIE,
  ROLE_LABELS,
  SESSION_COOKIE,
  STAFF_ROLES,
  type Role,
  type StaffRole,
} from "./roles";

export { canPostPublicCalendar, canReviewForms, hasConsoleAccess, INTERN_COOKIE, ROLE_LABELS, SESSION_COOKIE, STAFF_ROLES, type Role, type StaffRole };

export interface SessionUser {
  id: number;
  email: string;
  name: string;
  designation: string;
  phone: string;
  credentials: string;
  role: StaffRole;
  last_seen_at: string | null;
}

export interface SessionContext {
  role: Role;
  user: SessionUser | null;
}

const SESSION_TTL_DAYS = 30;
const INTERN_TTL_DAYS = 7;

export function createSession(userId: number): { token: string; expiresAt: string } {
  const db = getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(token);
  const expires = new Date(Date.now() + SESSION_TTL_DAYS * 86400 * 1000).toISOString();

  const nowIso = new Date().toISOString();
  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(nowIso);

  db.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)"
  ).run(tokenHash, userId, expires);

  db.prepare("UPDATE users SET last_seen_at = datetime('now') WHERE id = ?").run(userId);
  return { token, expiresAt: expires };
}

export function destroySessionByToken(token: string | undefined): void {
  if (!token) return;
  const db = getDb();
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashSessionToken(token));
}

export function isHttpsRequest(req?: Request): boolean {
  if (!req) return false;
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return req.url.startsWith("https://");
}

export function attachSessionCookie(res: NextResponse, token: string, expiresAt: string, req?: Request): void {
  res.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    secure: isHttpsRequest(req),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_DAYS * 86400,
    expires: new Date(expiresAt),
  });
}

export function clearSessionCookie(res: NextResponse, req?: Request): void {
  res.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    secure: isHttpsRequest(req),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export function attachInternCookie(res: NextResponse, req?: Request): void {
  res.cookies.set({
    name: INTERN_COOKIE,
    value: "1",
    httpOnly: true,
    secure: isHttpsRequest(req),
    sameSite: "lax",
    path: "/",
    maxAge: INTERN_TTL_DAYS * 86400,
  });
}

export function clearInternCookie(res: NextResponse, req?: Request): void {
  res.cookies.set({
    name: INTERN_COOKIE,
    value: "",
    httpOnly: true,
    secure: isHttpsRequest(req),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getSession(): Promise<SessionContext> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE)?.value;
  if (!raw) return { role: "guest", user: null };

  const db = getDb();
  const tokenHash = hashSessionToken(raw);
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.name, u.designation, u.phone, u.credentials, u.role, u.last_seen_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND u.active = 1`
    )
    .get(tokenHash) as (SessionUser & { expires_at: string }) | undefined;

  if (!row || new Date(row.expires_at).getTime() < Date.now()) {
    return { role: "guest", user: null };
  }

  return {
    role: row.role,
    user: {
      id: row.id,
      email: row.email || "",
      name: row.name,
      designation: row.designation,
      phone: row.phone,
      credentials: row.credentials,
      role: row.role,
      last_seen_at: row.last_seen_at,
    },
  };
}

export async function requireGate(): Promise<
  { ok: true; session: SessionContext } | { ok: false; response: NextResponse }
> {
  const [session, cookieStore] = await Promise.all([getSession(), cookies()]);
  const hasIntern = cookieStore.get(INTERN_COOKIE)?.value === "1";
  if (!session.user && !hasIntern) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Access gate required." }, { status: 401 }),
    };
  }
  return { ok: true, session };
}

export async function requireEmployee(): Promise<
  { ok: true; user: SessionUser; role: StaffRole } | { ok: false; response: NextResponse }
> {
  const session = await getSession();
  if (!session.user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Sign in with your studio account to access this resource." }, { status: 401 }),
    };
  }
  return { ok: true, user: session.user, role: session.user.role };
}

export async function requireRoles(
  allowed: StaffRole[],
  errorMessage = "Permission required."
): Promise<{ ok: true; user: SessionUser; role: StaffRole } | { ok: false; response: NextResponse }> {
  const session = await getSession();
  if (!session.user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  if (!allowed.includes(session.user.role)) {
    return {
      ok: false,
      response: NextResponse.json({ error: errorMessage }, { status: 403 }),
    };
  }
  return { ok: true, user: session.user, role: session.user.role };
}

export async function requireAdmin(): Promise<
  { ok: true; user: SessionUser } | { ok: false; response: NextResponse }
> {
  const session = await getSession();
  if (!session.user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  if (session.user.role !== "admin") {
    return {
      ok: false,
      response: NextResponse.json({ error: "Admin permission required." }, { status: 403 }),
    };
  }
  return { ok: true, user: session.user };
}
