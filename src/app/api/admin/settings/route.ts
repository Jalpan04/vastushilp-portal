import { NextRequest, NextResponse } from "next/server";
import { getDb, logActivity } from "@/lib/db";
import { requireAdmin, requireGate } from "@/lib/auth";

export async function GET() {
  const gate = await requireGate();
  if (!gate.ok) return gate.response;
  const session = gate.session;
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

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return NextResponse.json({ error: "Settings payload must be an object." }, { status: 400 });
  }
  const body = raw as Record<string, unknown>;

  const allowedPrefixes = ["guest_", "studio_", "signature_"];
  const validEntries = Object.entries(body).filter(
    ([key]) =>
      typeof key === "string" &&
      key.length > 0 &&
      key.length < 80 &&
      allowedPrefixes.some((p) => key.startsWith(p))
  );
  if (validEntries.length === 0) {
    return NextResponse.json({ error: "No valid setting keys provided." }, { status: 400 });
  }

  const db = getDb();
  const upsert = db.prepare(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  );

  const tx = db.transaction(() => {
    for (const [key, val] of validEntries) {
      upsert.run(key, String(val ?? "").slice(0, 500));
    }
  });
  tx();

  logActivity(auth.user, "update", "settings", "global", `Updated settings: ${validEntries.map(([k]) => k).join(", ")}`);
  const rows = db.prepare("SELECT key, value FROM settings").all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;
  return NextResponse.json({ settings });
}
