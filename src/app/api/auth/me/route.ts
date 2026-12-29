import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSession, INTERN_COOKIE } from "@/lib/auth";

export async function GET() {
  const [session, cookieStore] = await Promise.all([getSession(), cookies()]);
  const hasIntern = cookieStore.get(INTERN_COOKIE)?.value === "1";
  return NextResponse.json({
    role: session.role,
    user: session.user,
    hasIntern,
  });
}
