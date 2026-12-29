import { NextRequest, NextResponse } from "next/server";
import { INTERN_COOKIE, SESSION_COOKIE } from "@/lib/roles";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Cross-site request forgery check for browser-initiated API mutations
  if (pathname.startsWith("/api/") && MUTATING_METHODS.has(req.method)) {
    const origin = req.headers.get("origin");
    if (origin) {
      const expectedHost = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "")
        .split(",")[0]
        .trim()
        .toLowerCase();
      try {
        const originHost = new URL(origin).host.toLowerCase();
        if (!expectedHost || originHost !== expectedHost) {
          return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
        }
      } catch {
        return NextResponse.json({ error: "Invalid origin header." }, { status: 403 });
      }
    }
  }

  // Never gate API routes, Next internals, static files, or the Welcome page itself
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/brand/") ||
    pathname.startsWith("/fonts/") ||
    pathname.startsWith("/templates/") ||
    pathname === "/welcome" ||
    pathname === "/favicon.ico" ||
    pathname === "/pdf.worker.min.mjs" ||
    /\.(?:png|jpg|jpeg|svg|gif|webp|ico|otf|ttf|woff2?|css|js|mjs|map)$/i.test(pathname)
  ) {
    return NextResponse.next();
  }

  const hasSession = Boolean(req.cookies.get(SESSION_COOKIE)?.value);
  const hasIntern = req.cookies.get(INTERN_COOKIE)?.value === "1";

  if (!hasSession && !hasIntern) {
    const url = req.nextUrl.clone();
    url.pathname = "/welcome";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
