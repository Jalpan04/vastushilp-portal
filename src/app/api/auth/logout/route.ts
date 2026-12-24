import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, clearSessionCookie, destroySessionByToken } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE)?.value;
  destroySessionByToken(raw);
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, req);
  return res;
}
