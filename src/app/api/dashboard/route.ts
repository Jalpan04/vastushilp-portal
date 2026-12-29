import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireGate } from "@/lib/auth";

export async function GET() {
  const gate = await requireGate();
  if (!gate.ok) return gate.response;
  const session = gate.session;
  const isStaff = Boolean(session.user);
  const db = getDb();

  const recentFilesSql = isStaff
    ? `SELECT id, title, category, version, project_tag, created_at FROM files WHERE is_current = 1 ORDER BY created_at DESC, id DESC LIMIT 6`
    : `SELECT id, title, category, version, project_tag, created_at FROM files WHERE is_current = 1 AND visibility = 'guest' ORDER BY created_at DESC, id DESC LIMIT 6`;

  const recentlyUpdated = db.prepare(recentFilesSql).all();

  const libraryCount = (
    db.prepare(
      isStaff
        ? `SELECT COUNT(*) as c FROM files WHERE is_current = 1`
        : `SELECT COUNT(*) as c FROM files WHERE is_current = 1 AND visibility = 'guest'`
    ).get() as { c: number }
  ).c;
  const standardsCount = (
    db.prepare(
      isStaff
        ? `SELECT COUNT(*) as c FROM files WHERE is_current = 1 AND category IN ('standard', 'lineweight', 'reference')`
        : `SELECT COUNT(*) as c FROM files WHERE is_current = 1 AND visibility = 'guest' AND category IN ('standard', 'lineweight', 'reference')`
    ).get() as { c: number }
  ).c;
  const drawingsCount = (
    db.prepare(`SELECT COUNT(*) as c FROM drawings`).get() as { c: number }
  ).c;

  const studioCounts = {
    library: libraryCount,
    standards: standardsCount,
    drawings: drawingsCount,
  };

  if (!isStaff || !session.user) {
    return NextResponse.json({
      signedIn: false,
      recentlyUpdated,
      studioCounts,
      scheduleLabel: "Today",
      scheduleBookings: [],
      needsRevision: [],
      pendingSigns: [],
      unreadCount: 0,
    });
  }

  const now = new Date();
  const pad2 = (n: number) => String(n).padStart(2, "0");
  const todayPrefix = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const nowHhMm = `${todayPrefix}T${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  const tomorrowDate = new Date(now);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowPrefix = `${tomorrowDate.getFullYear()}-${pad2(tomorrowDate.getMonth() + 1)}-${pad2(tomorrowDate.getDate())}`;

  const todayUserBookings = db
    .prepare(
      `SELECT b.id, b.title, b.project_name, b.start_at, b.end_at, r.name as room_name
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       WHERE b.user_id = ? AND b.status = 'confirmed' AND b.start_at LIKE ?
       ORDER BY b.start_at ASC LIMIT 8`
    )
    .all(session.user.id, `${todayPrefix}%`) as Array<{
    id: number;
    title: string;
    project_name: string;
    start_at: string;
    end_at: string;
    room_name: string;
  }>;

  const hasRemainingToday = todayUserBookings.some((b) => b.end_at > nowHhMm);
  let scheduleLabel: "Today" | "Tomorrow" = "Today";
  let scheduleBookings = todayUserBookings;

  if (!hasRemainingToday) {
    const tomorrowBookings = db
      .prepare(
        `SELECT b.id, b.title, b.project_name, b.start_at, b.end_at, r.name as room_name
         FROM bookings b
         JOIN rooms r ON r.id = b.room_id
         WHERE b.user_id = ? AND b.status = 'confirmed' AND b.start_at LIKE ?
         ORDER BY b.start_at ASC LIMIT 8`
      )
      .all(session.user.id, `${tomorrowPrefix}%`) as typeof todayUserBookings;
    if (tomorrowBookings.length > 0) {
      scheduleLabel = "Tomorrow";
      scheduleBookings = tomorrowBookings;
    }
  }

  const needsRevision = db
    .prepare(
      `SELECT id, ref_no, form_type, title, revision_note
       FROM form_submissions
       WHERE author_id = ? AND status = 'needs_revision'
       ORDER BY updated_at DESC LIMIT 6`
    )
    .all(session.user.id);

  const leaveRows = db
    .prepare(
      `SELECT fs.id, fs.ref_no, fs.title, fs.payload_json, u.name as author_name
       FROM form_submissions fs
       JOIN users u ON u.id = fs.author_id
       WHERE fs.form_type = 'leave' AND fs.status IN ('submitted', 'under_review')
       ORDER BY fs.id DESC LIMIT 12`
    )
    .all() as Array<{ id: number; ref_no: string; title: string; payload_json: string; author_name: string }>;

  const pendingSigns = leaveRows
    .filter((lr) => {
      try {
        const p = JSON.parse(lr.payload_json || "{}") as Record<string, unknown>;
        return (
          (Number(p.signatory1Id) === session.user!.id && p.signatory1Status === "pending") ||
          (Number(p.signatory2Id) === session.user!.id && p.signatory2Status === "pending")
        );
      } catch {
        return false;
      }
    })
    .map((lr) => ({ id: lr.id, ref_no: lr.ref_no, title: lr.title, author_name: lr.author_name }));

  const unreadRow = db
    .prepare(
      `SELECT COUNT(*) as c FROM announcements a
       WHERE a.archived = 0
         AND (a.expires_at IS NULL OR a.expires_at = '' OR a.expires_at >= date('now'))
         AND NOT EXISTS (
           SELECT 1 FROM announcement_reads ar
           WHERE ar.announcement_id = a.id AND ar.user_id = ?
         )`
    )
    .get(session.user.id) as { c: number };

  return NextResponse.json({
    signedIn: true,
    recentlyUpdated,
    studioCounts,
    scheduleLabel,
    scheduleBookings,
    needsRevision,
    pendingSigns,
    unreadCount: unreadRow.c,
  });
}
