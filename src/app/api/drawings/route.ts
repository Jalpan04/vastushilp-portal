import { NextRequest, NextResponse } from "next/server";
import { getDb, logActivity } from "@/lib/db";
import { requireEmployee } from "@/lib/auth";
import { drawingCreateSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const project = (req.nextUrl.searchParams.get("project") || "").trim();
  const discipline = (req.nextUrl.searchParams.get("discipline") || "").trim();
  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();

  const db = getDb();
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (project) {
    clauses.push("d.project_name = ?");
    params.push(project);
  }
  if (discipline) {
    clauses.push("d.discipline = ?");
    params.push(discipline);
  }
  if (q) {
    clauses.push("(lower(d.code) LIKE ? OR lower(d.title) LIKE ? OR lower(d.project_name) LIKE ? OR lower(d.status) LIKE ?)");
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const drawings = db
    .prepare(
      `SELECT d.*, u.name as reserved_by_name
       FROM drawings d
       LEFT JOIN users u ON u.id = d.reserved_by
       ${where}
       ORDER BY d.project_name ASC, d.code ASC`
    )
    .all(...params);

  const projects = (
    db.prepare("SELECT DISTINCT project_name FROM drawings ORDER BY project_name ASC").all() as Array<{
      project_name: string;
    }>
  ).map((r) => r.project_name);

  return NextResponse.json({ drawings, projects });
}

export async function POST(req: NextRequest) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = drawingCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid drawing fields." },
      { status: 400 }
    );
  }

  const db = getDb();
  const code = parsed.data.code.trim().toUpperCase();
  const project = parsed.data.project_name.trim();

  try {
    const info = db
      .prepare(
        `INSERT INTO drawings (project_name, code, title, discipline, revision, status, last_issued_at, reserved_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        project,
        code,
        parsed.data.title.trim(),
        parsed.data.discipline,
        parsed.data.revision.trim(),
        parsed.data.status.trim(),
        parsed.data.last_issued_at || null,
        auth.user.id
      );

    const id = Number(info.lastInsertRowid);
    logActivity(auth.user, "create", "drawing", `${project}:${code}`, `Registered drawing ${code} (${project})`);
    return NextResponse.json({ id, code }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("UNIQUE")) {
      return NextResponse.json(
        { error: `Drawing code ${code} already exists in ${project}.` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Could not register drawing." }, { status: 500 });
  }
}
