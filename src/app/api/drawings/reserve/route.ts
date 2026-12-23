import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, logActivity } from "@/lib/db";
import { requireEmployee } from "@/lib/auth";
import { nextDrawingCode } from "@/lib/format";

const reserveSchema = z.object({
  project_name: z.string().min(1).max(140),
  discipline: z.enum(["Architectural", "Structural", "MEP", "Landscape"]),
  title: z.string().min(1).max(180).optional().default("Untitled Sheet (Reserved)"),
});

export async function POST(req: NextRequest) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = reserveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Project and discipline required." },
      { status: 400 }
    );
  }

  const db = getDb();
  const project = parsed.data.project_name.trim();
  const tx = db.transaction(() => {
    const existing = (
      db
        .prepare("SELECT code FROM drawings WHERE project_name = ? AND discipline = ?")
        .all(project, parsed.data.discipline) as Array<{ code: string }>
    ).map((r) => r.code);

    const code = nextDrawingCode(existing, parsed.data.discipline);
    const info = db
      .prepare(
        `INSERT INTO drawings (project_name, code, title, discipline, revision, status, reserved_by)
         VALUES (?, ?, ?, ?, 'R0', 'Reserved', ?)`
      )
      .run(project, code, parsed.data.title.trim(), parsed.data.discipline, auth.user.id);

    return { id: Number(info.lastInsertRowid), code };
  });

  const reserved = tx.immediate();
  logActivity(
    auth.user,
    "reserve",
    "drawing",
    `${project}:${reserved.code}`,
    `Reserved next ${parsed.data.discipline} sheet ${reserved.code} for ${project}`
  );

  const row = db
    .prepare(
      `SELECT d.*, u.name as reserved_by_name
       FROM drawings d
       LEFT JOIN users u ON u.id = d.reserved_by
       WHERE d.id = ?`
    )
    .get(reserved.id);

  return NextResponse.json({ drawing: row, code: reserved.code }, { status: 201 });
}
