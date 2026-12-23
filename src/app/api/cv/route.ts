import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireEmployee } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";

const periodEntrySchema = z.object({
  id: z.string().max(64),
  period: z.string().max(80),
  details: z.string().max(400),
});

const projectEntrySchema = z.union([
  z.object({
    id: z.string().max(64),
    year: z.string().max(40),
    category: z.string().max(120),
    project: z.string().max(240),
  }),
  z.string().max(240),
]);

const cvSchema = z.object({
  name: z.string().max(160),
  firm: z.string().max(160),
  profession: z.string().max(200),
  dob: z.string().max(40),
  nationality: z.string().max(80),
  yearsExperience: z.string().max(40),
  email: z.string().max(160),
  mobile: z.string().max(60),
  education: z.array(periodEntrySchema).max(20),
  employment: z.array(periodEntrySchema).max(30),
  memberships: z.array(z.string().max(240)).max(20),
  projects: z.array(projectEntrySchema).max(40),
  bio: z.string().max(4000),
});

export async function GET(req: NextRequest) {
  const allParam = req.nextUrl.searchParams.get("all") === "1";
  const db = getDb();

  if (allParam) {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const rows = db
      .prepare(
        `SELECT c.user_id, c.data_json, c.updated_at, u.name, u.email, u.designation
         FROM employee_cvs c
         JOIN users u ON u.id = c.user_id
         ORDER BY c.updated_at DESC`
      )
      .all() as Array<{
      user_id: number;
      data_json: string;
      updated_at: string;
      name: string;
      email: string;
      designation: string;
    }>;
    return NextResponse.json({
      cvs: rows.map((r) => ({
        user_id: r.user_id,
        name: r.name,
        email: r.email,
        designation: r.designation,
        updated_at: r.updated_at,
        data: JSON.parse(r.data_json),
      })),
    });
  }

  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const row = db
    .prepare("SELECT data_json, updated_at FROM employee_cvs WHERE user_id = ?")
    .get(auth.user.id) as { data_json: string; updated_at: string } | undefined;

  if (!row) {
    return NextResponse.json({ cv: null, updated_at: null });
  }

  try {
    return NextResponse.json({ cv: JSON.parse(row.data_json), updated_at: row.updated_at });
  } catch {
    return NextResponse.json({ cv: null, updated_at: null });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const parsed = cvSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid CV fields." },
      { status: 400 }
    );
  }

  const db = getDb();
  const json = JSON.stringify(parsed.data);
  db.prepare(
    `INSERT INTO employee_cvs (user_id, data_json, updated_at)
     VALUES (?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET data_json = excluded.data_json, updated_at = datetime('now')`
  ).run(auth.user.id, json);

  const saved = db
    .prepare("SELECT updated_at FROM employee_cvs WHERE user_id = ?")
    .get(auth.user.id) as { updated_at: string } | undefined;

  logActivity(auth.user, "cv_save", "cv", auth.user.id, `Updated studio CV (${parsed.data.name || auth.user.name})`);
  return NextResponse.json({ ok: true, updated_at: saved?.updated_at || new Date().toISOString() });
}
