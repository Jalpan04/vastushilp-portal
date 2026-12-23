import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import * as XLSX from "xlsx";

export interface PreviewSlide {
  label: string;
  imageDataUrl?: string;
  texts?: string[];
}

export interface PreviewSheet {
  name: string;
  headers: string[];
  rows: string[][];
  truncated?: boolean;
}

export interface PreviewArchiveEntry {
  path: string;
  sizeBytes: number;
}

export interface PreviewBimSummary {
  schema: string;
  authoringApp: string;
  projectName: string;
  storeys: string[];
  entities: Array<{ type: string; count: number }>;
}

export interface FilePreviewPayload {
  kind: "pdf" | "image" | "docx" | "slides" | "table" | "workbook" | "archive" | "bim" | "text" | "unsupported";
  ext: string;
  filename: string;
  sizeBytes: number;
  html?: string;
  slides?: PreviewSlide[];
  headers?: string[];
  rows?: string[][];
  sheets?: PreviewSheet[];
  entries?: PreviewArchiveEntry[];
  totalFiles?: number;
  bim?: PreviewBimSummary;
  text?: string;
  note?: string;
}

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "webp", "gif", "svg", "bmp"]);
const TEXT_EXTS = new Set(["txt", "md", "json", "xml", "html", "htm", "css", "js", "ts", "log", "yml", "yaml", "ini"]);

function getExt(filename: string): string {
  const ext = path.extname(filename || "").replace(/^\./, "").toLowerCase();
  return ext || "file";
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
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

async function previewPptx(buf: Buffer): Promise<PreviewSlide[]> {
  const zip = await JSZip.loadAsync(buf);
  const slidePaths = Object.keys(zip.files)
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || "0", 10);
      const nb = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || "0", 10);
      return na - nb;
    });

  const slides: PreviewSlide[] = [];
  for (let i = 0; i < Math.min(slidePaths.length, 40); i++) {
    const sp = slidePaths[i];
    const xml = await zip.file(sp)!.async("string");
    const texts: string[] = [];
    const paraMatches = xml.match(/<a:p\b[\s\S]*?<\/a:p>/g) || [];
    for (const p of paraMatches) {
      const runs = Array.from(p.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)).map((m) => decodeXmlEntities(m[1]));
      const line = runs.join("").trim();
      if (line) texts.push(line);
    }

    let imageDataUrl: string | undefined;
    const relPath = sp.replace("ppt/slides/", "ppt/slides/_rels/") + ".rels";
    const relEntry = zip.file(relPath);
    if (relEntry) {
      const relXml = await relEntry.async("string");
      const targetMatch = relXml.match(/Target="\.\.\/media\/([^"]+\.(?:png|jpe?g|webp))"/i);
      if (targetMatch) {
        const mediaEntry = zip.file(`ppt/media/${targetMatch[1]}`);
        if (mediaEntry) {
          const b64 = await mediaEntry.async("base64");
          const lower = targetMatch[1].toLowerCase();
          const mime = lower.endsWith(".png") ? "image/png" : lower.endsWith(".webp") ? "image/webp" : "image/jpeg";
          imageDataUrl = `data:${mime};base64,${b64}`;
        }
      }
    }

    slides.push({ label: `Slide ${i + 1}`, texts, imageDataUrl });
  }
  return slides;
}

function previewSpreadsheet(buf: Buffer): PreviewSheet[] {
  const wb = XLSX.read(buf, { type: "buffer" });
  const sheets: PreviewSheet[] = [];
  const MAX_ROWS = 250;

  for (const name of wb.SheetNames.slice(0, 15)) {
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: "",
      blankrows: false,
    });
    if (matrix.length === 0) continue;

    // Trim completely empty trailing columns
    const maxCols = Math.min(24, Math.max(...matrix.slice(0, MAX_ROWS + 1).map((r) => r.length)));
    const cleanMatrix = matrix.slice(0, MAX_ROWS + 1).map((r) =>
      Array.from({ length: maxCols }, (_, i) => {
        const v = r[i];
        return v === null || v === undefined ? "" : String(v).trim();
      })
    );

    const headers = cleanMatrix[0] || [];
    const rows = cleanMatrix.slice(1);
    sheets.push({
      name,
      headers,
      rows,
      truncated: matrix.length > MAX_ROWS + 1,
    });
  }
  return sheets;
}

async function previewZip(buf: Buffer): Promise<{ entries: PreviewArchiveEntry[]; totalFiles: number }> {
  const zip = await JSZip.loadAsync(buf);
  const allEntries: PreviewArchiveEntry[] = [];
  zip.forEach((relPath, file) => {
    if (file.dir || relPath.endsWith(".DS_Store") || relPath.startsWith("__MACOSX/")) return;
    const raw = file as unknown as { _data?: { uncompressedSize?: number } };
    allEntries.push({
      path: relPath,
      sizeBytes: raw._data?.uncompressedSize ?? 0,
    });
  });
  allEntries.sort((a, b) => a.path.localeCompare(b.path));
  return {
    entries: allEntries.slice(0, 200),
    totalFiles: allEntries.length,
  };
}

function previewIfc(text: string): PreviewBimSummary {
  const schemaMatch = text.match(/FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i);
  const appMatch = text.match(/IFCAPPLICATION\s*\([^,]+,\s*'[^']*',\s*'([^']+)'/i);
  const projMatch = text.match(/IFCPROJECT\s*\([^,]+,\s*[^,]+,\s*'([^']*)'/i);

  const storeys: string[] = [];
  const storeyRegex = /IFCBUILDINGSTOREY\s*\([^,]+,\s*[^,]+,\s*'([^']+)'/gi;
  let sm: RegExpExecArray | null;
  while ((sm = storeyRegex.exec(text)) !== null && storeys.length < 30) {
    if (sm[1] && !storeys.includes(sm[1])) storeys.push(sm[1]);
  }

  const counts = new Map<string, number>();
  const entityRegex = /^#\d+\s*=\s*(IFC[A-Z0-9]+)\s*\(/gm;
  const INTERESTING = new Set([
    "IFCWALL", "IFCWALLSTANDARDCASE", "IFCSLAB", "IFCDOOR", "IFCWINDOW",
    "IFCCOLUMN", "IFCBEAM", "IFCSTAIR", "IFCROOF", "IFCRAILING",
    "IFCSPACE", "IFCFURNISHINGELEMENT", "IFCCURTAINWALL", "IFCBUILDINGELEMENTPROXY",
  ]);
  let em: RegExpExecArray | null;
  while ((em = entityRegex.exec(text)) !== null) {
    const type = em[1];
    if (INTERESTING.has(type)) {
      counts.set(type, (counts.get(type) || 0) + 1);
    }
  }

  const entities = Array.from(counts.entries())
    .map(([type, count]) => ({ type: type.replace(/^IFC/, ""), count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  return {
    schema: schemaMatch?.[1] || "IFC",
    authoringApp: appMatch?.[1] || "BIM Export",
    projectName: projMatch?.[1] || "Untitled BIM Model",
    storeys,
    entities,
  };
}

export async function extractFilePreview(absPath: string, filename: string): Promise<FilePreviewPayload> {
  const stat = fs.statSync(absPath);
  const ext = getExt(filename);
  const base = { ext, filename, sizeBytes: stat.size };

  if (ext === "pdf") return { ...base, kind: "pdf" };
  if (IMAGE_EXTS.has(ext)) return { ...base, kind: "image" };
  if (ext === "docx") return { ...base, kind: "docx" };

  if (ext === "xlsx" || ext === "xls") {
    const buf = fs.readFileSync(absPath);
    const sheets = previewSpreadsheet(buf);
    if (sheets.length > 0) {
      return { ...base, kind: "workbook", sheets };
    }
    return { ...base, kind: "unsupported", note: "Empty spreadsheet or unreadable workbook." };
  }

  if (ext === "csv" || ext === "tsv") {
    const text = fs.readFileSync(absPath, "utf8").slice(0, 200_000);
    const delim = ext === "tsv" ? "\t" : ",";
    const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 200);
    const parsed = lines.map((l) => parseCsvLine(l, delim));
    return { ...base, kind: "table", headers: parsed[0] || [], rows: parsed.slice(1) };
  }

  if (ext === "pptx") {
    const buf = fs.readFileSync(absPath);
    const slides = await previewPptx(buf);
    if (slides.length > 0) return { ...base, kind: "slides", slides };
    return { ...base, kind: "unsupported", note: "Download to open in Microsoft PowerPoint." };
  }

  if (ext === "zip") {
    const buf = fs.readFileSync(absPath);
    const { entries, totalFiles } = await previewZip(buf);
    return { ...base, kind: "archive", entries, totalFiles };
  }

  if (ext === "ifc") {
    const text = fs.readFileSync(absPath, "utf8").slice(0, 3_000_000);
    return { ...base, kind: "bim", bim: previewIfc(text) };
  }

  if (TEXT_EXTS.has(ext)) {
    const text = fs.readFileSync(absPath, "utf8").slice(0, 200_000);
    return { ...base, kind: "text", text };
  }

  return {
    ...base,
    kind: "unsupported",
    note: `Direct browser preview is not available for .${ext} files. Download to open in the native studio application.`,
  };
}
