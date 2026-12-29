import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  attachInternCookie,
  clearSessionCookie,
  destroySessionByToken,
  SESSION_COOKIE,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  const cookieStore = await cookies();
  destroySessionByToken(cookieStore.get(SESSION_COOKIE)?.value);
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, req);
  attachInternCookie(res, req);
  return res;
}
