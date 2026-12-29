import fs from "node:fs";
import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";
import { requireGate } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { storage } from "@/lib/storage";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
  const mimeLower = (file.mime_type || "").toLowerCase();
  const isHtml =
    /\.(x?html?|svgz?)$/i.test(lowerName) ||
    /^text\/html\b/i.test(mimeLower) ||
    /^application\/xhtml\+xml\b/i.test(mimeLower);
  const isSvg = lowerName.endsWith(".svg") || /^image\/svg\+xml\b/i.test(mimeLower);
  const inline = req.nextUrl.searchParams.get("inline") === "1" && !isHtml;
  const disp = `${inline ? "inline" : "attachment"}; filename="${encodeURIComponent(file.original_name || file.title)}"`;
  const range = req.headers.get("range");
  const baseHeaders: Record<string, string> = {
    "Accept-Ranges": "bytes",
    "Content-Type": isHtml ? "application/octet-stream" : file.mime_type || "application/octet-stream",
    "Content-Disposition": disp,
    "X-Content-Type-Options": "nosniff",
  };
  if (inline && isSvg) {
    baseHeaders["Content-Security-Policy"] = "default-src 'none'; sandbox";
  }

  if (range) {
    const match = range.trim().match(/^bytes=(\d*)-(\d*)$/);
    if (!match || (match[1] === "" && match[2] === "")) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${total}` },
      });
    }
    let start: number;
    let end: number;
    if (match[1] === "") {
      const suffix = Number(match[2]);
      if (!Number.isFinite(suffix) || suffix <= 0) {
        return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
      }
      start = Math.max(0, total - suffix);
      end = total - 1;
    } else {
      start = Number(match[1]);
      end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
    }
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total || start > end) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${total}` },
      });
    }
    const chunkSize = end - start + 1;
    const nodeStream = fs.createReadStream(absPath, { start, end });
    req.signal.addEventListener("abort", () => nodeStream.destroy(), { once: true });
    return new NextResponse(Readable.toWeb(nodeStream) as ReadableStream, {
      status: 206,
      headers: {
        ...baseHeaders,
        "Content-Range": `bytes ${start}-${end}/${total}`,
        "Content-Length": String(chunkSize),
      },
    });
  }

  const nodeStream = fs.createReadStream(absPath);
  req.signal.addEventListener("abort", () => nodeStream.destroy(), { once: true });
  return new NextResponse(Readable.toWeb(nodeStream) as ReadableStream, {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(total),
    },
  });
}
