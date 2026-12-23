import { NextResponse } from "next/server";

export async function GET() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || "http://portal.sangath.local:3000/api/auth/google/callback";
  const domain = process.env.STUDIO_EMAIL_DOMAIN || "vssangath.org";

  if (!clientId) {
    return NextResponse.json(
      { error: "Google Workspace OAuth is not configured yet. Use local studio email sign-in." },
      { status: 501 }
    );
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    hd: domain,
    prompt: "select_account",
  });

  return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}
