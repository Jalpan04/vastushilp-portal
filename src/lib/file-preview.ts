import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";

export interface PreviewSlide {
  label: string;
  imageDataUrl?: string;
  texts?: string[];
}

export interface FilePreviewPayload {
  kind: "pdf" | "image" | "docx" | "slides" | "table" | "text" | "unsupported";
  ext: string;
  filename: string;
  sizeBytes: number;
  html?: string;
  slides?: PreviewSlide[];
  headers?: string[];
  rows?: string[][];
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

    // Check slide relationships for a primary embedded image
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

    slides.push({
      label: `Slide ${i + 1}`,
      texts,
      imageDataUrl,
    });
  }
  return slides;
}

async function previewXlsx(buf: Buffer): Promise<{ headers: string[]; rows: string[][] }> {
  const zip = await JSZip.loadAsync(buf);
  const sharedStrings: string[] = [];
  const ssFile = zip.file("xl/sharedStrings.xml");
  if (ssFile) {
    const ssXml = await ssFile.async("string");
    const siMatches = ssXml.match(/<si\b[\s\S]*?<\/si>/g) || [];
    for (const si of siMatches) {
      const ts = Array.from(si.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)).map((m) => decodeXmlEntities(m[1]));
      sharedStrings.push(ts.join(""));
    }
  }

  const sheetFile = zip.file("xl/worksheets/sheet1.xml");
  if (!sheetFile) return { headers: [], rows: [] };
  const sheetXml = await sheetFile.async("string");
  const rowMatches = sheetXml.match(/<row\b[\s\S]*?<\/row>/g) || [];
  const parsed: string[][] = [];

  for (const rXml of rowMatches.slice(0, 120)) {
    const cells: string[] = [];
    const cMatches = rXml.match(/<c\b[\s\S]*?(?:<\/c>|\/>)/g) || [];
    for (const cXml of cMatches) {
      const isShared = /\bt="s"/.test(cXml);
      const isInline = /\bt="inlineStr"/.test(cXml);
      if (isInline) {
        const t = cXml.match(/<t\b[^>]*>([\s\S]*?)<\/t>/);
        cells.push(t ? decodeXmlEntities(t[1]) : "");
      } else {
        const v = cXml.match(/<v>([\s\S]*?)<\/v>/);
        if (!v) {
          cells.push("");
        } else if (isShared) {
          cells.push(sharedStrings[parseInt(v[1], 10)] ?? "");
        } else {
          cells.push(decodeXmlEntities(v[1]));
        }
      }
    }
    if (cells.some((c) => c.trim())) parsed.push(cells);
  }

  const headers = parsed[0] || [];
  const rows = parsed.slice(1);
  return { headers, rows };
}

export async function extractFilePreview(absPath: string, filename: string): Promise<FilePreviewPayload> {
  const stat = fs.statSync(absPath);
  const ext = getExt(filename);
  const base = { ext, filename, sizeBytes: stat.size };

  if (ext === "pdf") {
    return { ...base, kind: "pdf" };
  }
  if (IMAGE_EXTS.has(ext)) {
    return { ...base, kind: "image" };
  }

  if (ext === "docx") {
    return { ...base, kind: "docx" };
  }

  if (ext === "key") {
    return {
      ...base,
      kind: "unsupported",
      note: "Apple Keynote (.key) cannot be rendered natively in a browser. Download to open in Keynote.",
    };
  }

  if (ext === "pptx") {
    const buf = fs.readFileSync(absPath);
    const slides = await previewPptx(buf);
    if (slides.length > 0) {
      return { ...base, kind: "slides", slides };
    }
    return { ...base, kind: "unsupported", note: "Download to open in Microsoft PowerPoint." };
  }

  if (ext === "ppt") {
    return {
      ...base,
      kind: "unsupported",
      note: "Legacy PowerPoint (.ppt) binary cannot be rendered natively in a browser. Download to open in PowerPoint.",
    };
  }

  if (ext === "csv" || ext === "tsv") {
    const text = fs.readFileSync(absPath, "utf8").slice(0, 200_000);
    const delim = ext === "tsv" ? "\t" : ",";
    const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 150);
    const parsed = lines.map((l) => parseCsvLine(l, delim));
    return { ...base, kind: "table", headers: parsed[0] || [], rows: parsed.slice(1) };
  }

  if (ext === "xlsx") {
    const buf = fs.readFileSync(absPath);
    const { headers, rows } = await previewXlsx(buf);
    if (headers.length > 0 || rows.length > 0) {
      return { ...base, kind: "table", headers, rows };
    }
    return { ...base, kind: "unsupported", note: "Empty spreadsheet or unsupported sheet format." };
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
