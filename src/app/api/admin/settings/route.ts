import { NextRequest, NextResponse } from "next/server";
import { getDb, logActivity } from "@/lib/db";
import { getSession, requireAdmin } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  const db = getDb();
  const rows = db.prepare("SELECT key, value FROM settings").all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = {};
  for (const r of rows) {
    if (session.role === "admin" || r.key.startsWith("guest_") || r.key.startsWith("studio_") || r.key.startsWith("signature_")) {
      settings[r.key] = r.value;
    }
  }
  return NextResponse.json({ settings });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const db = getDb();
  const upsert = db.prepare(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  );

  const tx = db.transaction(() => {
    for (const [key, val] of Object.entries(body)) {
      if (typeof key === "string" && key.length > 0 && key.length < 80) {
        upsert.run(key, String(val ?? ""));
      }
    }
  });
  tx();

  logActivity(auth.user, "update", "settings", "global", `Updated settings: ${Object.keys(body).join(", ")}`);
  const rows = db.prepare("SELECT key, value FROM settings").all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;
  return NextResponse.json({ settings });
}
