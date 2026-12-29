import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { canReviewForms, requireGate } from "@/lib/auth";
import { CORE_PAGE_SLUGS, FILE_CATEGORY_LABELS } from "@/lib/format";

export async function GET(req: NextRequest) {
  const gate = await requireGate();
  if (!gate.ok) return gate.response;
  const session = gate.session;
  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  if (!q) {
    return NextResponse.json({ results: [] });
  }
  const isStaff = Boolean(session.user);
  const db = getDb();
  const like = `%${q}%`;

  const results: Array<{
    type: string;
    title: string;
    meta: string;
    href: string;
    preview?: {
      title: string;
      filename: string;
      previewUrl: string;
      downloadUrl: string;
      inlineUrl: string;
      sizeBytes: number;
    };
  }> = [];

  // Custom studio documents (/docs/[slug])
  const corePlaceholders = CORE_PAGE_SLUGS.map(() => "?").join(", ");
  const docSql = isStaff
    ? `SELECT slug, title, version FROM pages
       WHERE slug NOT IN (${corePlaceholders})
         AND (lower(title) LIKE ? OR lower(slug) LIKE ? OR lower(content) LIKE ?)
       ORDER BY title ASC LIMIT 6`
    : `SELECT slug, title, version FROM pages
       WHERE visibility = 'guest'
         AND slug NOT IN (${corePlaceholders})
         AND (lower(title) LIKE ? OR lower(slug) LIKE ? OR lower(content) LIKE ?)
       ORDER BY title ASC LIMIT 6`;

  const customDocs = db.prepare(docSql).all(...CORE_PAGE_SLUGS, like, like, like) as Array<{
    slug: string;
    title: string;
    version: string;
  }>;
  for (const doc of customDocs) {
    results.push({
      type: "Document",
      title: doc.title,
      meta: `Studio Document v${doc.version}`,
      href: `/docs/${doc.slug}?hl=${encodeURIComponent(q)}`,
    });
  }

  // Announcements (exclude expired)
  const annSql = isStaff
    ? `SELECT id, title, category FROM announcements
       WHERE archived = 0 AND (expires_at IS NULL OR expires_at = '' OR date(expires_at) >= date('now'))
         AND (lower(title) LIKE ? OR lower(body) LIKE ? OR lower(category) LIKE ?)
       ORDER BY pinned DESC, id DESC LIMIT 6`
    : `SELECT id, title, category FROM announcements
       WHERE archived = 0 AND visibility = 'public' AND (expires_at IS NULL OR expires_at = '' OR date(expires_at) >= date('now'))
         AND (lower(title) LIKE ? OR lower(body) LIKE ? OR lower(category) LIKE ?)
       ORDER BY pinned DESC, id DESC LIMIT 6`;

  const anns = db.prepare(annSql).all(like, like, like) as Array<{ id: number; title: string; category: string }>;
  for (const a of anns) {
    results.push({ type: "Notice", title: a.title, meta: a.category, href: `/#notice-${a.id}` });
  }

  // Files
  const fileSql = isStaff
    ? `SELECT id, title, category, subcategory, version, project_tag, original_name, size_bytes FROM files
       WHERE is_current = 1 AND (lower(title) LIKE ? OR lower(description) LIKE ? OR lower(original_name) LIKE ? OR lower(project_tag) LIKE ?)
       ORDER BY created_at DESC LIMIT 8`
    : `SELECT id, title, category, subcategory, version, project_tag, original_name, size_bytes FROM files
       WHERE is_current = 1 AND visibility = 'guest' AND (lower(title) LIKE ? OR lower(description) LIKE ? OR lower(original_name) LIKE ? OR lower(project_tag) LIKE ?)
       ORDER BY created_at DESC LIMIT 8`;

  const catRoute: Record<string, string> = {
    standard: "/library/architecture/archicad-standards",
    reference: "/library/architecture/documentation-standards",
    lineweight: "/library/architecture/documentation-standards",
    software: "/library/software-ai",
    ai_resource: "/library/software-ai/prompt-bank",
    visualization: "/library/graphics",
    graphics_outreach: "/library/graphics",
    graphics_standards: "/library/graphics",
    graphics_social: "/library/graphics/social-media",
    graphics_models: "/library/graphics",
    graphics_publications: "/library/graphics",
    quantity: "/library/engineering/boq",
    compliance: "/library/engineering/data-sheets",
    graphic: "/library/graphics",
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
    subcategory: string;
    version: string;
    project_tag: string;
    original_name: string;
    size_bytes: number;
  }>;
  const previewExts = new Set(["pdf", "png", "jpg", "jpeg", "webp", "gif", "svg", "csv", "tsv", "txt", "md", "json", "xml", "zip"]);
  for (const f of files) {
    const label = FILE_CATEGORY_LABELS[f.category] || f.category;
    let base = catRoute[f.category] || "/library/architecture";
    if (f.category === "template") {
      if (f.subcategory === "Project Report") base = "/work/project-report";
      else if (f.subcategory === "Site Report") base = "/work/site-report";
      else if (f.subcategory === "Snag List") base = "/work/snag";
    }
    const fname = f.original_name || f.title;
    const ext = fname.includes(".") ? fname.split(".").pop()!.toLowerCase() : "";
    const canPreview = previewExts.has(ext);
    results.push({
      type: canPreview && ext === "pdf" ? "PDF" : "File",
      title: f.title,
      meta: `${label} v${f.version}${f.project_tag ? ` / ${f.project_tag}` : ""}`,
      href: `${base}?hl=file-${f.id}`,
      ...(canPreview
        ? {
            preview: {
              title: f.title,
              filename: fname,
              previewUrl: `/api/files/${f.id}/preview`,
              downloadUrl: `/api/files/${f.id}/download`,
              inlineUrl: `/api/files/${f.id}/download?inline=1`,
              sizeBytes: f.size_bytes,
            },
          }
        : {}),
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
        href: `/drawings?project=${encodeURIComponent(d.project_name)}&hl=drawing-${d.id}`,
      });
    }

    const forms = db
      .prepare(
        `SELECT id, ref_no, form_type, title, project_name, status FROM form_submissions
         WHERE (author_id = ? OR ? = 1)
           AND (lower(ref_no) LIKE ? OR lower(title) LIKE ? OR lower(project_name) LIKE ?)
         ORDER BY id DESC LIMIT 6`
      )
      .all(session.user!.id, canReviewForms(session.role) ? 1 : 0, like, like, like) as Array<{
      id: number;
      ref_no: string;
      form_type: string;
      title: string;
      project_name: string;
      status: string;
    }>;
    for (const f of forms) {
      const slug = f.form_type === "travel" ? "reimbursement" : f.form_type.replace("_", "-");
      const href =
        f.form_type === "travel" || f.form_type === "leave" || f.form_type === "handover"
          ? `/inbox?inspect=${f.id}`
          : `/work/${slug}?ref=${encodeURIComponent(f.ref_no)}&hl=form-${encodeURIComponent(f.ref_no)}`;
      results.push({
        type: "Form",
        title: `${f.ref_no} — ${f.title}`,
        meta: f.status.replaceAll("_", " "),
        href,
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
        href: `/transmittals?id=${encodeURIComponent(t.transmittal_id)}&hl=tx-${encodeURIComponent(t.transmittal_id)}`,
      });
    }
  }

  return NextResponse.json({ results });
}
