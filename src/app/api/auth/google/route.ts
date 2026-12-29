import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isHttpsRequest } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${new URL(req.url).origin}/api/auth/google/callback`;
  const domain = process.env.STUDIO_EMAIL_DOMAIN || "sangath.org";

  if (!clientId) {
    return NextResponse.json(
      { error: "Google Workspace OAuth is not configured yet. Use local studio name sign-in." },
      { status: 501 }
    );
  }

  const state = crypto.randomBytes(24).toString("hex");
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    hd: domain,
    prompt: "select_account",
    state,
  });

  const res = NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  res.cookies.set("oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
    secure: isHttpsRequest(req),
  });
  return res;
}
