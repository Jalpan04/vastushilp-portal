import fs from "node:fs";
import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { storage } from "@/lib/storage";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  const db = getDb();

  const file = db.prepare("SELECT * FROM files WHERE id = ?").get(Number(id)) as
    | {
        id: number;
        title: string;
        storage_type: string;
        storage_key: string;
        original_name: string;
        mime_type: string;
        size_bytes: number;
        visibility: "guest" | "employee";
      }
    | undefined;

  if (!file) return NextResponse.json({ error: "File not found." }, { status: 404 });
  if (file.visibility === "employee" && session.role === "guest") {
    return NextResponse.json({ error: "Sign in with your studio account to download this file." }, { status: 403 });
  }

  if (file.storage_type !== "local" || !storage.exists(file.storage_key)) {
    return NextResponse.json({ error: "File unavailable on local storage." }, { status: 404 });
  }

  const absPath = storage.getAbsolutePath(file.storage_key);
  const stat = fs.statSync(absPath);
  const total = stat.size;
  const lowerName = (file.original_name || file.title || "").toLowerCase();
  const isHtml = lowerName.endsWith(".html") || lowerName.endsWith(".htm") || file.mime_type === "text/html";
  const isSvg = lowerName.endsWith(".svg") || file.mime_type === "image/svg+xml";
  const inline = req.nextUrl.searchParams.get("inline") === "1" && !isHtml;
  const disp = `${inline ? "inline" : "attachment"}; filename="${encodeURIComponent(file.original_name || file.title)}"`;
  const range = req.headers.get("range");
  const baseHeaders: Record<string, string> = {
    "Accept-Ranges": "bytes",
    "Content-Type": file.mime_type || "application/octet-stream",
    "Content-Disposition": disp,
    "X-Content-Type-Options": "nosniff",
  };
  if (inline && isSvg) {
    baseHeaders["Content-Security-Policy"] = "default-src 'none'; sandbox";
  }

  if (range) {
    const match = range.match(/bytes=(\d+)-(\d*)/);
    if (match) {
      const start = Number(match[1]);
      const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total || start > end) {
        return new NextResponse(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${total}` },
        });
      }
      const chunkSize = end - start + 1;
      const nodeStream = fs.createReadStream(absPath, { start, end });
      return new NextResponse(Readable.toWeb(nodeStream) as ReadableStream, {
        status: 206,
        headers: {
          ...baseHeaders,
          "Content-Range": `bytes ${start}-${end}/${total}`,
          "Content-Length": String(chunkSize),
        },
      });
    }
  }

  const nodeStream = fs.createReadStream(absPath);
  return new NextResponse(Readable.toWeb(nodeStream) as ReadableStream, {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(total),
    },
  });
}
