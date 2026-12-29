import { NextRequest, NextResponse } from "next/server";
import { requireEmployee, requireRoles } from "@/lib/auth";
import { getDb, logActivity } from "@/lib/db";
import { storage } from "@/lib/storage";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Toggle bookmark for logged-in employee
  const auth = await requireEmployee();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const fileId = Number(id);
  if (!Number.isInteger(fileId) || fileId <= 0) {
    return NextResponse.json({ error: "Invalid file ID." }, { status: 400 });
  }
  const db = getDb();
  const fileExists = db.prepare("SELECT 1 FROM files WHERE id = ?").get(fileId);
  if (!fileExists) return NextResponse.json({ error: "File not found." }, { status: 404 });

  const existing = db.prepare("SELECT 1 FROM bookmarks WHERE user_id = ? AND file_id = ?").get(auth.user.id, fileId);
  if (existing) {
    db.prepare("DELETE FROM bookmarks WHERE user_id = ? AND file_id = ?").run(auth.user.id, fileId);
    return NextResponse.json({ bookmarked: false });
  }
  db.prepare("INSERT OR IGNORE INTO bookmarks (user_id, file_id) VALUES (?, ?)").run(auth.user.id, fileId);
  return NextResponse.json({ bookmarked: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRoles(["admin", "dev"], "Admin or Dev permission required.");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const fileId = Number(id);
  if (!Number.isInteger(fileId) || fileId <= 0) {
    return NextResponse.json({ error: "Invalid file ID." }, { status: 400 });
  }
  const db = getDb();
  const row = db
    .prepare("SELECT id, title, storage_key, is_current, supersedes_id FROM files WHERE id = ?")
    .get(fileId) as
    | { id: number; title: string; storage_key: string; is_current: number; supersedes_id: number | null }
    | undefined;
  if (!row) return NextResponse.json({ error: "Not found." }, { status: 404 });

  // Delete DB row (and restore previous revision if current) before removing file from disk
  const delTx = db.transaction(() => {
    db.prepare("DELETE FROM files WHERE id = ?").run(fileId);
    if (row.is_current === 1 && row.supersedes_id) {
      db.prepare("UPDATE files SET is_current = 1 WHERE id = ?").run(row.supersedes_id);
    }
  });
  delTx();

  if (row.storage_key) storage.deleteFile(row.storage_key);
  logActivity(auth.user, "delete", "file", fileId, `Deleted file "${row.title}"`);
  return NextResponse.json({ ok: true });
}
