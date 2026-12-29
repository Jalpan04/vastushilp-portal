import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { attachSessionCookie, clearInternCookie, createSession } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state") || "";
  const cookieState = req.cookies.get("oauth_state")?.value || "";
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${new URL(req.url).origin}/api/auth/google/callback`;
  const allowedDomain = (process.env.STUDIO_EMAIL_DOMAIN || "sangath.org").toLowerCase();

  if (!code || !clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/?authError=oauth_unconfigured", req.url));
  }
  const stateBuf = Buffer.from(state);
  const cookieBuf = Buffer.from(cookieState);
  if (!state || stateBuf.length !== cookieBuf.length || !crypto.timingSafeEqual(stateBuf, cookieBuf)) {
    return NextResponse.redirect(new URL("/?authError=oauth_state_invalid", req.url));
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/?authError=token_exchange_failed", req.url));
    }
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return NextResponse.redirect(new URL("/?authError=no_access_token", req.url));
    }

    const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!userRes.ok) {
      return NextResponse.redirect(new URL("/?authError=userinfo_failed", req.url));
    }
    const profile = (await userRes.json()) as { email?: string; name?: string; email_verified?: boolean; hd?: string };
    const email = (profile.email || "").toLowerCase();

    if (!profile.email_verified || !email.endsWith(`@${allowedDomain}`) || (profile.hd && profile.hd.toLowerCase() !== allowedDomain)) {
      return NextResponse.redirect(new URL("/?authError=domain_restricted", req.url));
    }

    const db = getDb();
    let user = db.prepare("SELECT id, email, active FROM users WHERE email = ?").get(email) as
      | { id: number; email: string; active: number }
      | undefined;

    if (!user) {
      let baseName = (profile.name || email.split("@")[0]).trim();
      const taken = db.prepare("SELECT 1 FROM users WHERE lower(name) = lower(?)").get(baseName);
      if (taken) baseName = `${baseName} (${email.split("@")[0]})`;
      const inserted = db
        .prepare("INSERT INTO users (email, name, role) VALUES (?, ?, 'employee')")
        .run(email, baseName);
      user = { id: Number(inserted.lastInsertRowid), email, active: 1 };
      logActivity(user, "create", "user", user.id, `Provisioned employee via Google OAuth: ${email}`);
    }

    if (!user.active) {
      return NextResponse.redirect(new URL("/?authError=account_disabled", req.url));
    }

    const { token, expiresAt } = createSession(user.id);
    logActivity(user, "login", "user", user.id, `${email} signed in via Google OAuth`);

    const res = NextResponse.redirect(new URL("/", req.url));
    res.cookies.delete("oauth_state");
    clearInternCookie(res, req);
    attachSessionCookie(res, token, expiresAt, req);
    return res;
  } catch {
    return NextResponse.redirect(new URL("/?authError=oauth_offline", req.url));
  }
}
