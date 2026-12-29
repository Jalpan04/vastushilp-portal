import JSZip from "jszip";

export interface CvPeriodEntry {
  id: string;
  period: string;
  details: string;
}

export interface CvProjectEntry {
  id: string;
  year: string;
  category: string;
  project: string;
}

export interface CvData {
  name: string;
  firm: string;
  profession: string;
  dob: string;
  nationality: string;
  yearsExperience: string;
  email: string;
  mobile: string;
  education: CvPeriodEntry[];
  employment: CvPeriodEntry[];
  memberships: string[];
  projects: CvProjectEntry[];
  bio: string;
}

const RED = "A8424D";
const INK = "231F20";
const MUTED = "444444";
const CONTENT_W = 10205; // 180 mm (18 cm) exact content width

function escXml(str: string): string {
  return (str || "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function runXml(text: string, opts: { size?: number; bold?: boolean; color?: string } = {}): string {
  const sz = opts.size ?? 20;
  const color = opts.color ?? INK;
  const bXml = opts.bold ? `<w:b w:val="1"/><w:bCs w:val="1"/>` : `<w:b w:val="0"/><w:bCs w:val="0"/>`;
  const iXml = `<w:i w:val="0"/><w:iCs w:val="0"/>`;
  return `<w:r><w:rPr><w:rFonts w:ascii="SF Pro Display" w:hAnsi="SF Pro Display" w:cs="SF Pro Display" w:eastAsia="SF Pro Display"/>${bXml}${iXml}<w:color w:val="${color}"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${escXml(text)}</w:t></w:r>`;
}

function cellXml(widthDxa: number, paragraphsXml: string, bordered = true): string {
  const borders = bordered
    ? `<w:top w:val="single" w:sz="6" w:space="0" w:color="${RED}"/><w:left w:val="single" w:sz="6" w:space="0" w:color="${RED}"/><w:bottom w:val="single" w:sz="6" w:space="0" w:color="${RED}"/><w:right w:val="single" w:sz="6" w:space="0" w:color="${RED}"/>`
    : `<w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/>`;
  // 1 mm top/bottom (57 dxa), 2 mm left/right (113 dxa)
  const pad = bordered
    ? `<w:top w:w="57" w:type="dxa"/><w:left w:w="113" w:type="dxa"/><w:bottom w:w="57" w:type="dxa"/><w:right w:w="113" w:type="dxa"/>`
    : `<w:top w:w="40" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="80" w:type="dxa"/>`;
  return `<w:tc><w:tcPr><w:tcW w:w="${widthDxa}" w:type="dxa"/><w:tcBorders>${borders}</w:tcBorders><w:shd w:val="clear" w:color="auto" w:fill="FFFFFF"/><w:tcMar>${pad}</w:tcMar><w:vAlign w:val="center"/></w:tcPr>${paragraphsXml}</w:tc>`;
}

function cellParaXml(text: string, size = 20, bold = false, color = INK): string {
  const lines = (text || "").split(/\r?\n/);
  return lines
    .map(
      (line) =>
        `<w:p><w:pPr><w:spacing w:before="20" w:after="20" w:line="276" w:lineRule="auto"/></w:pPr>${runXml(line, { size, bold, color })}</w:p>`
    )
    .join("");
}

function sectionHeadXml(label: string): string {
  return `<w:p><w:pPr><w:keepNext/><w:spacing w:before="220" w:after="80" w:line="276" w:lineRule="auto"/></w:pPr>${runXml(label.toUpperCase(), { size: 20, bold: true, color: RED })}</w:p>`;
}

function tableWrapXml(cols: number[], rowsXml: string, bordered = true): string {
  const total = cols.reduce((a, b) => a + b, 0);
  const grid = cols.map((w) => `<w:gridCol w:w="${w}"/>`).join("");
  const tblBorders = bordered
    ? ""
    : `<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/><w:jc w:val="center"/>${tblBorders}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${rowsXml}</w:tbl>`;
}

function twoColRowXml(
  w1: number,
  w2: number,
  left: string,
  right: string,
  bordered = true,
  minH = 240,
  leftColor = INK
): string {
  return `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${minH}" w:hRule="atLeast"/></w:trPr>${cellXml(w1, cellParaXml(left, 20, false, leftColor), bordered)}${cellXml(w2, cellParaXml(right), bordered)}</w:tr>`;
}

function threeColRowXml(
  w1: number,
  w2: number,
  w3: number,
  c1: string,
  c2: string,
  c3: string,
  isHeader = false
): string {
  const hdrXml = isHeader ? `<w:tblHeader/>` : "";
  return `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="250" w:hRule="atLeast"/>${hdrXml}</w:trPr>${cellXml(w1, cellParaXml(c1, 20, isHeader))}${cellXml(w2, cellParaXml(c2, 20, isHeader))}${cellXml(w3, cellParaXml(c3, 20, isHeader))}</w:tr>`;
}

function singleColRowXml(w: number, text: string, minH = 250): string {
  return `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${minH}" w:hRule="atLeast"/></w:trPr>${cellXml(w, cellParaXml(text))}</w:tr>`;
}

function formatDobYmd(iso: string): string {
  if (!iso) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  return m ? `${m[1]}/${m[2]}/${m[3]}` : iso;
}

export function sortScoreFromPeriod(text: string): number {
  const s = (text || "").toLowerCase();
  if (/\b(present|current|now|ongoing)\b/.test(s)) return 9999;
  const years = s.match(/\b(19|20)\d{2}\b/g);
  if (!years || years.length === 0) return 0;
  return Math.max(...years.map(Number));
}

export function sortPeriodEntriesLatestFirst(entries: CvPeriodEntry[]): CvPeriodEntry[] {
  return entries
    .filter((e) => e.period.trim() || e.details.trim())
    .slice()
    .sort((a, b) => sortScoreFromPeriod(b.period) - sortScoreFromPeriod(a.period));
}

export function sortProjectEntriesLatestFirst(entries: CvProjectEntry[]): CvProjectEntry[] {
  return entries
    .filter((p) => p.year.trim() || p.category.trim() || p.project.trim())
    .slice()
    .sort((a, b) => sortScoreFromPeriod(b.year) - sortScoreFromPeriod(a.year));
}

function buildCvBodyXml(cv: CvData): string {
  let xml = "";

  xml += `<w:p><w:pPr><w:spacing w:before="0" w:after="60" w:line="276" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>${runXml("CURRICULUM VITAE", { size: 20, bold: true })}</w:p>`;
  xml += `<w:p><w:pPr><w:spacing w:before="0" w:after="200" w:line="276" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>${runXml("VSS  |  Vastushilpa Sangath LLP", { size: 20 })}</w:p>`;

  const personalPairs: Array<[string, string]> = [
    ["Name", cv.name.trim()],
    ["Firm", cv.firm.trim()],
    ["Profession", cv.profession.trim()],
    ["Date of birth", formatDobYmd(cv.dob).trim()],
    ["Nationality", cv.nationality.trim()],
    ["Years of experience", cv.yearsExperience.trim()],
    ["Email address", cv.email.trim()],
    ["Mobile number", cv.mobile.trim()],
  ].filter(([, val]) => Boolean(val)) as Array<[string, string]>;

  if (personalPairs.length > 0) {
    xml += sectionHeadXml("PERSONAL DETAILS");
    const rows = personalPairs
      .map(([label, val]) => twoColRowXml(3405, 6800, label, val, false, 220, MUTED))
      .join("");
    xml += tableWrapXml([3405, 6800], rows, false);
  }

  const eduList = sortPeriodEntriesLatestFirst(cv.education);
  if (eduList.length > 0) {
    xml += sectionHeadXml("EDUCATION");
    const rows = eduList.map((e) => twoColRowXml(2205, 8000, e.period.trim(), e.details.trim())).join("");
    xml += tableWrapXml([2205, 8000], rows);
  }

  const empList = sortPeriodEntriesLatestFirst(cv.employment);
  if (empList.length > 0) {
    xml += sectionHeadXml("EMPLOYMENT HISTORY");
    const rows = empList.map((e) => twoColRowXml(2205, 8000, e.period.trim(), e.details.trim())).join("");
    xml += tableWrapXml([2205, 8000], rows);
  }

  const memList = cv.memberships.map((m) => m.trim()).filter(Boolean);
  if (memList.length > 0) {
    xml += sectionHeadXml("PROFESSIONAL MEMBERSHIPS");
    const rows = memList.map((m) => singleColRowXml(CONTENT_W, m)).join("");
    xml += tableWrapXml([CONTENT_W], rows);
  }

  const projList = sortProjectEntriesLatestFirst(cv.projects);
  if (projList.length > 0) {
    xml += sectionHeadXml("PROJECT EXPERIENCE");
    const headerRow = threeColRowXml(1405, 2700, 6100, "YEAR", "PROJECT CATEGORY", "PROJECT", true);
    const dataRows = projList
      .map((p) => threeColRowXml(1405, 2700, 6100, p.year.trim(), p.category.trim(), p.project.trim()))
      .join("");
    xml += tableWrapXml([1405, 2700, 6100], headerRow + dataRows);
  }

  if (cv.bio.trim()) {
    xml += sectionHeadXml("BRIEF DESCRIPTION OF YOURSELF");
    xml += tableWrapXml([CONTENT_W], singleColRowXml(CONTENT_W, cv.bio.trim(), 900));
  }

  return xml;
}

export async function buildCvDocxBlob(cv: CvData): Promise<{ blob: Blob; filename: string }> {
  const res = await fetch("/templates/mom-template.docx");
  if (!res.ok) throw new Error("Could not load VSS CV template");
  const zip = await JSZip.loadAsync(await res.arrayBuffer());
  const docFile = zip.file("word/document.xml");
  if (!docFile) throw new Error("Invalid CV template archive");

  const origXml = await docFile.async("string");
  const bodyStartMatch = origXml.match(/^[\s\S]*?<w:body>/);
  const sectPrMatch = origXml.match(/<w:sectPr[\s\S]*?<\/w:sectPr>\s*<\/w:body>\s*<\/w:document>\s*$/);
  if (!bodyStartMatch || !sectPrMatch) {
    throw new Error("Unexpected CV template structure");
  }

  zip.file("word/document.xml", bodyStartMatch[0] + buildCvBodyXml(cv) + sectPrMatch[0]);
  const blob = await zip.generateAsync({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });

  const slug = (cv.name || "Staff").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "") || "Staff";
  return { blob, filename: `VSS_CV_${slug}.docx` };
}

export async function downloadCvDocx(cv: CvData): Promise<void> {
  const { blob, filename } = await buildCvDocxBlob(cv);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
