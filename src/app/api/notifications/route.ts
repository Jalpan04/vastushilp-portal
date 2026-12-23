import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export interface NotificationItem {
  id: string;
  kind: "revision" | "status" | "notice" | "booking" | "admin_pending";
  title: string;
  meta: string;
  href: string;
  urgent?: boolean;
}

const FORM_ROUTE: Record<string, string> = {
  travel: "/forms/travel",
  leave: "/forms/leave",
  handover: "/forms/handover",
  mom: "/forms/mom",
  snag: "/forms/snag",
  site_report: "/forms/site-report",
  project_report: "/forms/project-report",
};

export async function GET() {
  const session = await getSession();
  if (!session.user) {
    return NextResponse.json({ items: [], unreadCount: 0 });
  }

  const db = getDb();
  const items: NotificationItem[] = [];

  if (session.role === "admin") {
    const pending = db
      .prepare(
        `SELECT fs.id, fs.ref_no, fs.title, u.name as author_name
         FROM form_submissions fs
         JOIN users u ON u.id = fs.author_id
         WHERE fs.form_type != 'mom' AND fs.status IN ('submitted', 'under_review')
         ORDER BY fs.id DESC LIMIT 8`
      )
      .all() as Array<{ id: number; ref_no: string; title: string; author_name: string }>;

    for (const p of pending) {
      items.push({
        id: `adm-${p.id}`,
        kind: "admin_pending",
        title: `${p.ref_no} — ${p.title}`,
        meta: `Pending review · ${p.author_name}`,
        href: `/admin?inspect=${p.id}`,
        urgent: true,
      });
    }
    return NextResponse.json({ items, unreadCount: items.length });
  }

  // Employee notifications: forms needing revision, recent status updates, unread notices, overridden bookings
  const myForms = db
    .prepare(
      `SELECT id, ref_no, form_type, title, status, revision_note
       FROM form_submissions
       WHERE author_id = ? AND status IN ('needs_revision', 'approved', 'settled')
       ORDER BY updated_at DESC LIMIT 6`
    )
    .all(session.user.id) as Array<{
    id: number;
    ref_no: string;
    form_type: string;
    title: string;
    status: string;
    revision_note: string;
  }>;

  for (const f of myForms) {
    const base = FORM_ROUTE[f.form_type] || "/forms";
    if (f.status === "needs_revision") {
      items.push({
        id: `rev-${f.id}`,
        kind: "revision",
        title: `Revision requested: ${f.title}`,
        meta: f.revision_note ? `${f.ref_no} · ${f.revision_note}` : f.ref_no,
        href: `${base}?edit=${f.id}`,
        urgent: true,
      });
    } else {
      items.push({
        id: `st-${f.id}`,
        kind: "status",
        title: `${f.title} (${f.status})`,
        meta: f.ref_no,
        href: `/forms/submissions?inspect=${f.id}`,
      });
    }
  }

  const unreadNotices = db
    .prepare(
      `SELECT a.id, a.title, a.category
       FROM announcements a
       WHERE a.archived = 0
         AND (a.expires_at IS NULL OR a.expires_at = '' OR a.expires_at > datetime('now'))
         AND NOT EXISTS (
           SELECT 1 FROM announcement_reads r WHERE r.announcement_id = a.id AND r.user_id = ?
         )
       ORDER BY a.pinned DESC, a.id DESC LIMIT 5`
    )
    .all(session.user.id) as Array<{ id: number; title: string; category: string }>;

  for (const n of unreadNotices) {
    items.push({
      id: `notice-${n.id}`,
      kind: "notice",
      title: n.title,
      meta: `Unread · ${n.category}`,
      href: `/#notice-${n.id}`,
      urgent: true,
    });
  }

  const overridden = db
    .prepare(
      `SELECT id, title, start_at, override_reason FROM bookings
       WHERE user_id = ? AND status = 'overridden' AND start_at >= date('now')
       ORDER BY id DESC LIMIT 3`
    )
    .all(session.user.id) as Array<{ id: number; title: string; start_at: string; override_reason: string | null }>;

  for (const b of overridden) {
    items.push({
      id: `ovr-${b.id}`,
      kind: "booking",
      title: `Room slot reassigned: ${b.title}`,
      meta: b.override_reason || b.start_at.slice(0, 16),
      href: "/rooms",
      urgent: true,
    });
  }

  // Pending 2-signature leave approvals assigned to this employee
  const leaveCandidates = db
    .prepare(
      `SELECT fs.id, fs.ref_no, fs.title, fs.payload_json, u.name as author_name
       FROM form_submissions fs
       JOIN users u ON u.id = fs.author_id
       WHERE fs.form_type = 'leave' AND fs.status IN ('submitted', 'under_review')
       ORDER BY fs.id DESC LIMIT 12`
    )
    .all() as Array<{ id: number; ref_no: string; title: string; payload_json: string; author_name: string }>;

  for (const lc of leaveCandidates) {
    try {
      const p = JSON.parse(lc.payload_json || "{}") as Record<string, unknown>;
      const s1Pending = Number(p.signatory1Id) === session.user.id && p.signatory1Status === "pending";
      const s2Pending = Number(p.signatory2Id) === session.user.id && p.signatory2Status === "pending";
      if (s1Pending || s2Pending) {
        items.push({
          id: `sign-${lc.id}`,
          kind: "revision",
          title: `Signature needed: ${lc.author_name} — ${lc.title}`,
          meta: `${lc.ref_no} · Click to review & sign`,
          href: `/forms/submissions?inspect=${lc.id}`,
          urgent: true,
        });
      }
    } catch {}
  }

  const urgentCount = items.filter((i) => i.urgent).length;
  return NextResponse.json({ items, unreadCount: urgentCount });
}
