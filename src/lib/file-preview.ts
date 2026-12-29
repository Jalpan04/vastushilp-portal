import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";

export interface PreviewArchiveEntry {
  path: string;
  sizeBytes: number;
}

export interface FilePreviewPayload {
  kind: "pdf" | "image" | "table" | "archive" | "text" | "unsupported";
  ext: string;
  filename: string;
  sizeBytes: number;
  headers?: string[];
  rows?: string[][];
  entries?: PreviewArchiveEntry[];
  totalFiles?: number;
  text?: string;
  note?: string;
}

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "webp", "gif", "svg", "bmp"]);
const TEXT_EXTS = new Set(["txt", "md", "json", "xml", "log", "yml", "yaml", "ini"]);

function getExt(filename: string): string {
  const ext = path.extname(filename || "").replace(/^\./, "").toLowerCase();
  return ext || "file";
}

function parseCsvLine(line: string, delim: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delim && !inQuotes) {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

async function previewZip(buf: Buffer): Promise<{ entries: PreviewArchiveEntry[]; totalFiles: number }> {
  const zip = await JSZip.loadAsync(buf);
  const all = Object.values(zip.files)
    .filter((f) => !f.dir && !f.name.startsWith("__MACOSX/") && !f.name.endsWith(".DS_Store"))
    .sort((a, b) => a.name.localeCompare(b.name));

  const entries: PreviewArchiveEntry[] = all.slice(0, 200).map((f) => {
    const internal = f as unknown as { _data?: { uncompressedSize?: number } };
    return {
      path: f.name,
      sizeBytes: internal._data?.uncompressedSize ?? 0,
    };
  });
  return { entries, totalFiles: all.length };
}

function readHeadUtf8(absPath: string, maxBytes = 200_000): string {
  const fd = fs.openSync(absPath, "r");
  try {
    const stat = fs.fstatSync(fd);
    const len = Math.min(stat.size, maxBytes);
    if (len <= 0) return "";
    const buf = Buffer.allocUnsafe(len);
    const read = fs.readSync(fd, buf, 0, len, 0);
    return buf.subarray(0, read).toString("utf8");
  } finally {
    fs.closeSync(fd);
  }
}

export async function extractFilePreview(absPath: string, filename: string): Promise<FilePreviewPayload> {
  const stat = fs.statSync(absPath);
  const ext = getExt(filename);
  const base = { ext, filename, sizeBytes: stat.size };

  if (ext === "pdf") return { ...base, kind: "pdf" };
  if (IMAGE_EXTS.has(ext)) return { ...base, kind: "image" };

  if (ext === "csv" || ext === "tsv") {
    const text = readHeadUtf8(absPath, 200_000);
    const delim = ext === "tsv" ? "\t" : ",";
    const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 200);
    const parsed = lines.map((l) => parseCsvLine(l, delim));
    return { ...base, kind: "table", headers: parsed[0] || [], rows: parsed.slice(1) };
  }

  if (ext === "zip") {
    if (stat.size > 50 * 1024 * 1024) {
      return {
        ...base,
        kind: "unsupported",
        note: "Archive is too large to preview in browser. Download to inspect its contents.",
      };
    }
    const buf = fs.readFileSync(absPath);
    const { entries, totalFiles } = await previewZip(buf);
    return { ...base, kind: "archive", entries, totalFiles };
  }

  if (TEXT_EXTS.has(ext)) {
    const text = readHeadUtf8(absPath, 200_000);
    return { ...base, kind: "text", text };
  }

  return {
    ...base,
    kind: "unsupported",
    note: `Direct browser preview is disabled for .${ext} files so formatting is never lost. Download to open in the native application.`,
  };
}
