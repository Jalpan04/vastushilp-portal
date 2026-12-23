import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { FILE_CATEGORY_LABELS } from "@/lib/format";

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  if (!q) {
    return NextResponse.json({ results: [] });
  }

  const session = await getSession();
  const isStaff = session.role === "employee" || session.role === "admin";
  const db = getDb();
  const like = `%${q}%`;

  const results: Array<{
    type: string;
    title: string;
    meta: string;
    href: string;
  }> = [];

  // Announcements
  const annSql = isStaff
    ? `SELECT id, title, category FROM announcements
       WHERE archived = 0 AND (lower(title) LIKE ? OR lower(body) LIKE ? OR lower(category) LIKE ?)
       ORDER BY pinned DESC, id DESC LIMIT 6`
    : `SELECT id, title, category FROM announcements
       WHERE archived = 0 AND visibility = 'public' AND (lower(title) LIKE ? OR lower(body) LIKE ? OR lower(category) LIKE ?)
       ORDER BY pinned DESC, id DESC LIMIT 6`;

  const anns = db.prepare(annSql).all(like, like, like) as Array<{ id: number; title: string; category: string }>;
  for (const a of anns) {
    results.push({ type: "Notice", title: a.title, meta: a.category, href: `/#notice-${a.id}` });
  }

  // Files
  const fileSql = isStaff
    ? `SELECT id, title, category, version, project_tag FROM files
       WHERE is_current = 1 AND (lower(title) LIKE ? OR lower(description) LIKE ? OR lower(original_name) LIKE ? OR lower(project_tag) LIKE ?)
       ORDER BY created_at DESC LIMIT 8`
    : `SELECT id, title, category, version, project_tag FROM files
       WHERE is_current = 1 AND visibility = 'guest' AND (lower(title) LIKE ? OR lower(description) LIKE ? OR lower(original_name) LIKE ? OR lower(project_tag) LIKE ?)
       ORDER BY created_at DESC LIMIT 8`;

  const catRoute: Record<string, string> = {
    standard: "/library/architecture/archicad-standards",
    reference: "/library/architecture/documentation-standards",
    lineweight: "/library/architecture/documentation-standards",
    software: "/library/software-ai",
    ai_resource: "/library/software-ai/prompt-bank",
    visualization: "/library/graphics/standards",
    graphics_outreach: "/library/graphics/standards",
    graphics_standards: "/library/graphics/standards",
    graphics_social: "/library/graphics/social-media",
    graphics_models: "/library/graphics/standards",
    graphics_publications: "/library/graphics/standards",
    quantity: "/library/engineering/boq",
    compliance: "/library/engineering/data-sheets",
    graphic: "/library/graphics/standards",
    tender: "/library/tenders/documents-to-apply",
    misc: "/library/misc",
    handbook: "/handbook",
    template: "/formats",
    form_template: "/work",
  };

  const files = db.prepare(fileSql).all(like, like, like, like) as Array<{
    id: number;
    title: string;
    category: string;
    version: string;
    project_tag: string;
  }>;
  for (const f of files) {
    const label = FILE_CATEGORY_LABELS[f.category] || f.category;
    results.push({
      type: "File",
      title: f.title,
      meta: `${label} v${f.version}${f.project_tag ? ` / ${f.project_tag}` : ""}`,
      href: catRoute[f.category] || "/library/architecture",
    });
  }

  // Staff-only resources
  if (isStaff) {
    const drawings = db
      .prepare(
        `SELECT id, project_name, code, title, discipline FROM drawings
         WHERE lower(code) LIKE ? OR lower(title) LIKE ? OR lower(project_name) LIKE ?
         ORDER BY project_name ASC, code ASC LIMIT 6`
      )
      .all(like, like, like) as Array<{
      id: number;
      project_name: string;
      code: string;
      title: string;
      discipline: string;
    }>;
    for (const d of drawings) {
      results.push({
        type: "Drawing",
        title: `${d.code} — ${d.title}`,
        meta: `${d.project_name} / ${d.discipline}`,
        href: `/drawings?project=${encodeURIComponent(d.project_name)}`,
      });
    }

    const forms = db
      .prepare(
        `SELECT id, ref_no, form_type, title, project_name, status FROM form_submissions
         WHERE (author_id = ? OR ? = 1)
           AND (lower(ref_no) LIKE ? OR lower(title) LIKE ? OR lower(project_name) LIKE ?)
         ORDER BY id DESC LIMIT 6`
      )
      .all(session.user!.id, session.role === "admin" ? 1 : 0, like, like, like) as Array<{
      id: number;
      ref_no: string;
      form_type: string;
      title: string;
      project_name: string;
      status: string;
    }>;
    for (const f of forms) {
      const slug = f.form_type === "travel" ? "reimbursement" : f.form_type.replace("_", "-");
      results.push({
        type: "Form",
        title: `${f.ref_no} — ${f.title}`,
        meta: f.status.replace("_", " "),
        href: `/work/${slug}?ref=${encodeURIComponent(f.ref_no)}`,
      });
    }

    const transmittals = db
      .prepare(
        `SELECT transmittal_id, project_name, recipient_name FROM transmittals
         WHERE lower(transmittal_id) LIKE ? OR lower(project_name) LIKE ? OR lower(recipient_name) LIKE ?
         ORDER BY id DESC LIMIT 5`
      )
      .all(like, like, like) as Array<{
      transmittal_id: string;
      project_name: string;
      recipient_name: string;
    }>;
    for (const t of transmittals) {
      results.push({
        type: "Transmittal",
        title: `${t.transmittal_id} — ${t.project_name}`,
        meta: t.recipient_name,
        href: `/transmittals?id=${encodeURIComponent(t.transmittal_id)}`,
      });
    }
  }

  return NextResponse.json({ results });
}
