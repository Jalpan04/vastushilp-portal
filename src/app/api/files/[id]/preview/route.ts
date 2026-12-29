import { NextRequest, NextResponse } from "next/server";
import { requireGate } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { extractFilePreview } from "@/lib/file-preview";
import { storage } from "@/lib/storage";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireGate();
  if (!gate.ok) return gate.response;
  const { id } = await params;
  const session = gate.session;
  const db = getDb();

  const file = db.prepare("SELECT * FROM files WHERE id = ?").get(Number(id)) as
    | {
        id: number;
        title: string;
        storage_type: string;
        storage_key: string;
        original_name: string;
        visibility: "guest" | "employee";
      }
    | undefined;

  if (!file) return NextResponse.json({ error: "File not found." }, { status: 404 });
  if (file.visibility === "employee" && session.role === "guest") {
    return NextResponse.json({ error: "Sign in with your studio account to preview this file." }, { status: 403 });
  }
  if (file.storage_type !== "local" || !storage.exists(file.storage_key)) {
    return NextResponse.json({ error: "File unavailable on local storage." }, { status: 404 });
  }

  try {
    const absPath = storage.getAbsolutePath(file.storage_key);
    const preview = await extractFilePreview(absPath, file.original_name || file.title);
    return NextResponse.json({ preview });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not generate preview." },
      { status: 500 }
    );
  }
}
