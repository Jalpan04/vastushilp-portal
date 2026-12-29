import { NextRequest, NextResponse } from "next/server";
import { getDb, logActivity } from "@/lib/db";
import { requireEmployee } from "@/lib/auth";
import { allocateNextTransmittalId } from "@/lib/sequences";
import { transmittalSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const project = (req.nextUrl.searchParams.get("project") || "").trim();
  const direction = (req.nextUrl.searchParams.get("direction") || "").trim();

  const db = getDb();
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (project) {
    clauses.push("t.project_name = ?");
    params.push(project);
  }
  if (direction === "outgoing" || direction === "incoming") {
    clauses.push("t.direction = ?");
    params.push(direction);
  }
  if (q) {
    clauses.push(
      "(lower(t.transmittal_id) LIKE ? OR lower(t.project_name) LIKE ? OR lower(t.recipient_name) LIKE ? OR lower(t.recipient_firm) LIKE ?)"
    );
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT t.*, u.name as created_by_name, u.email as created_by_email
       FROM transmittals t
       LEFT JOIN users u ON u.id = t.created_by
       ${where}
       ORDER BY t.id DESC`
    )
    .all(...params) as Array<Record<string, unknown>>;

  const transmittals = rows.map((r) => ({
    ...r,
    drawings: safeJson(r.drawings_json as string, []),
    linked_file_ids: safeJson(r.linked_file_ids_json as string, []),
  }));

  return NextResponse.json({ transmittals });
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

  const parsed = transmittalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid transmittal payload." },
      { status: 400 }
    );
  }

  const db = getDb();
  const year = new Date(parsed.data.issue_date).getFullYear() || new Date().getFullYear();

  const createTx = db.transaction(() => {
    const transmittalId = allocateNextTransmittalId(db, year);
    const info = db
      .prepare(
        `INSERT INTO transmittals (
          transmittal_id, project_name, recipient_name, recipient_firm, issue_date,
          purpose, direction, drawings_json, linked_file_ids_json, notes, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        transmittalId,
        parsed.data.project_name.trim(),
        parsed.data.recipient_name.trim(),
        parsed.data.recipient_firm.trim(),
        parsed.data.issue_date,
        parsed.data.purpose,
        parsed.data.direction,
        JSON.stringify(parsed.data.drawings),
        JSON.stringify(parsed.data.linked_file_ids),
        parsed.data.notes.trim(),
        auth.user.id
      );
    return { id: Number(info.lastInsertRowid), transmittalId };
  });

  const { id, transmittalId } = createTx.immediate();
  logActivity(
    auth.user,
    "create",
    "transmittal",
    transmittalId,
    `Issued ${parsed.data.direction} transmittal ${transmittalId} for ${parsed.data.project_name}`
  );

  return NextResponse.json({ id, transmittal_id: transmittalId }, { status: 201 });
}

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
