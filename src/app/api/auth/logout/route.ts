import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, clearSessionCookie, destroySessionByToken } from "@/lib/auth";

export async function POST() {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE)?.value;
  destroySessionByToken(raw);
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
