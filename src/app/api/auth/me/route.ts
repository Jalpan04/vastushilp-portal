import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  return NextResponse.json({
    role: session.role,
    user: session.user,
    googleEnabled,
    studioDomain: process.env.STUDIO_EMAIL_DOMAIN || "vssangath.org",
  });
}
