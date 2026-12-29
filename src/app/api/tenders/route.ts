import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireEmployee, requireRoles } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";

const tenderCreateSchema = z.object({
  project_name: z.string().min(1).max(140),
  title: z.string().min(2).max(180),
  due_date: z.string().min(8).max(20),
  estimated_value: z.coerce.number().min(0).optional().default(0),
  vendor_name: z.string().max(140).optional().default(""),
  status: z.enum(["Draft", "Floating", "Evaluation", "Awarded", "Closed"]).optional().default("Floating"),
  notes: z.string().max(1000).optional().default(""),
});

export async function GET() {
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;

  const db = getDb();
  const tenders = db.prepare("SELECT * FROM tenders ORDER BY id DESC").all();
  return NextResponse.json({ tenders });
}

export async function POST(req: NextRequest) {
  const auth = await requireRoles(["admin", "studio_lead", "accounts"], "Admin, Studio Lead, or Accounts permission required.");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = tenderCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please complete required tender fields." }, { status: 400 });
  }

  const db = getDb();
  const year = new Date().getFullYear();
  const prefix = `VS-TND-${year}-`;

  const createTx = db.transaction(() => {
    const rows = db.prepare("SELECT tender_ref FROM tenders WHERE tender_ref LIKE ?").all(`${prefix}%`) as Array<{ tender_ref: string }>;
    let max = 0;
    for (const r of rows) {
      const n = parseInt(r.tender_ref.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > max) max = n;
    }
    const tenderRef = `${prefix}${String(max + 1).padStart(3, "0")}`;

    const info = db
      .prepare(
        `INSERT INTO tenders (tender_ref, project_name, title, due_date, estimated_value, vendor_name, status, notes, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        tenderRef,
        parsed.data.project_name.trim(),
        parsed.data.title.trim(),
        parsed.data.due_date,
        parsed.data.estimated_value,
        parsed.data.vendor_name.trim(),
        parsed.data.status,
        parsed.data.notes.trim(),
        auth.user.id
      );

    return { tenderRef, rowId: info.lastInsertRowid };
  });

  const { tenderRef, rowId } = createTx.immediate();
  const tender = db.prepare("SELECT * FROM tenders WHERE id = ?").get(rowId);
  logActivity(auth.user, "create", "tender", tenderRef, `Created tender ${tenderRef}: ${parsed.data.title}`);
  return NextResponse.json({ tender }, { status: 201 });
}
