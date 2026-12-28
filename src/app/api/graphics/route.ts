import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import JSZip from "jszip";

const GRAPHICS_ROOT = path.join(process.cwd(), "Graphics & Communication");

type GraphicsItem =
  | { kind: "file"; relPath: string; downloadName: string; mime: string }
  | { kind: "zip"; relPath: string; downloadName: string };

const ITEMS: Record<string, GraphicsItem> = {
  "company-profile": {
    kind: "file",
    relPath: path.join("Company Profile Template", "VSS_CP_202601029.key"),
    downloadName: "VSS_CP_202601029.key",
    mime: "application/octet-stream",
  },
  keynote: {
    kind: "file",
    relPath: path.join("Keynote Template", "Keynote Template.key"),
    downloadName: "Keynote Template.key",
    mime: "application/octet-stream",
  },
  "project-report": {
    kind: "zip",
    relPath: path.join("Project Report Template", "DYP Report_20260303 Folder"),
    downloadName: "DYP Report_20260303 Folder.zip",
  },
  "instagram-hiring": {
    kind: "zip",
    relPath: path.join("Instagram Templates", "HIRING TEMPLATE"),
    downloadName: "HIRING TEMPLATE.zip",
  },
  "instagram-story": {
    kind: "file",
    relPath: path.join("Instagram Templates", "STORY POST FORMAT.indd"),
    downloadName: "STORY POST FORMAT.indd",
    mime: "application/octet-stream",
  },
  "email-jobs": {
    kind: "file",
    relPath: path.join("Email respose Template", "Jobs.pdf"),
    downloadName: "Jobs.pdf",
    mime: "application/pdf",
  },
  "email-project": {
    kind: "file",
    relPath: path.join("Email respose Template", "Project.pdf"),
    downloadName: "Project.pdf",
    mime: "application/pdf",
  },
  "email-indd": {
    kind: "file",
    relPath: path.join("Email respose Template", "Email responce letters.indd"),
    downloadName: "Email responce letters.indd",
    mime: "application/octet-stream",
  },
};

function addDirToZip(zip: JSZip, dirPath: string, baseInZip: string) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const full = path.join(dirPath, entry.name);
    const rel = baseInZip ? `${baseInZip}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      addDirToZip(zip, full, rel);
    } else if (entry.isFile()) {
      zip.file(rel, fs.createReadStream(full));
    }
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const key = searchParams.get("item") || "";
  const inline = searchParams.get("inline") === "1";
  const preview = searchParams.get("preview") === "1";

  const item = ITEMS[key];
  if (!item) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  const targetPath = path.resolve(GRAPHICS_ROOT, item.relPath);
  if (!targetPath.startsWith(path.resolve(GRAPHICS_ROOT))) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }

  if (!fs.existsSync(targetPath)) {
    return NextResponse.json({ error: "File not found on disk" }, { status: 404 });
  }

  if (item.kind === "zip") {
    const zip = new JSZip();
    const rootName = path.basename(targetPath);
    addDirToZip(zip, targetPath, rootName);
    const zipStream = zip.generateNodeStream({
      type: "nodebuffer",
      streamFiles: true,
      compression: "STORE",
    });
    return new NextResponse(Readable.toWeb(zipStream as unknown as Readable) as ReadableStream, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${item.downloadName}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const stat = fs.statSync(targetPath);
  if (preview && item.mime === "application/pdf") {
    return NextResponse.json({
      preview: {
        kind: "pdf",
        title: item.downloadName,
        filename: item.downloadName,
        mime: item.mime,
        sizeBytes: stat.size,
      },
    });
  }

  const total = stat.size;
  const disposition = inline ? "inline" : "attachment";
  const baseHeaders: Record<string, string> = {
    "Accept-Ranges": "bytes",
    "Content-Type": item.mime,
    "Content-Disposition": `${disposition}; filename="${item.downloadName}"`,
    "X-Content-Type-Options": "nosniff",
  };

  const range = req.headers.get("range");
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
      const nodeStream = fs.createReadStream(targetPath, { start, end });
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

  const nodeStream = fs.createReadStream(targetPath);
  return new NextResponse(Readable.toWeb(nodeStream) as ReadableStream, {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(total),
    },
  });
}
