import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  clearInternCookie,
  clearSessionCookie,
  destroySessionByToken,
  SESSION_COOKIE,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE)?.value;
  destroySessionByToken(raw);
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, req);
  clearInternCookie(res, req);
  return res;
}
