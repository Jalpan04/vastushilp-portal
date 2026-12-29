import JSZip from "jszip";

export interface MomDocData {
  projectName: string;
  venue: string;
  dateTimeLabel: string;
  externalFirm: string;
  vssAttendees: string[];
  externalAttendees: string[];
  bodyHtml: string;
}

const RED = "A8424D";
const RED_UPPER = "A8424D";
const INK = "231F20";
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

interface RunStyle {
  bold?: boolean;
  italic?: boolean;
  strike?: boolean;
  size?: number;
  color?: string;
}

function makeRunXml(text: string, style: RunStyle = {}): string {
  if (!text) return "";
  const sz = style.size ?? 20;
  const color = style.color ?? INK;
  const colorUpper = color.toUpperCase();
  const bXml = style.bold ? `<w:b w:val="1"/><w:bCs w:val="1"/>` : `<w:b w:val="0"/><w:bCs w:val="0"/>`;
  const iXml = `<w:i w:val="0"/><w:iCs w:val="0"/>`;
  const sXml = style.strike ? `<w:strike w:val="1"/>` : "";
  return `<w:r><w:rPr><w:rFonts w:ascii="SF Pro Display" w:hAnsi="SF Pro Display" w:cs="SF Pro Display" w:eastAsia="SF Pro Display"/>${bXml}${iXml}${sXml}<w:outline w:val="0"/><w:color w:val="${color}"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/><w:rtl w:val="0"/><w:lang w:val="en-US"/><w14:textFill><w14:solidFill><w14:srgbClr w14:val="${colorUpper}"/></w14:solidFill></w14:textFill></w:rPr><w:t xml:space="preserve">${escXml(text)}</w:t></w:r>`;
}

function collectInlineRunsXml(node: Node, style: RunStyle = {}): string {
  if (node.nodeType === Node.TEXT_NODE) {
    const raw = node.textContent ?? "";
    if (!raw) return "";
    return makeRunXml(raw, style);
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (tag === "br") {
    return `<w:r><w:br/></w:r>`;
  }
  if (tag === "ul" || tag === "ol") {
    return "";
  }
  const next: RunStyle = {
    bold: style.bold || tag === "strong" || tag === "b" || tag === "h1" || tag === "h2" || tag === "h3" || tag === "h4",
    italic: style.italic || tag === "em" || tag === "i",
    strike: style.strike || tag === "s" || tag === "strike" || tag === "del",
    size: 20,
  };
  let out = "";
  el.childNodes.forEach((child) => {
    out += collectInlineRunsXml(child, next);
  });
  return out;
}

function makeBodyParaXml(runsXml: string, spacingAttr = `w:before="0" w:after="140" w:line="276" w:lineRule="auto"`, extraPpr = ""): string {
  return `<w:p><w:pPr><w:pStyle w:val="Body"/>${extraPpr}<w:spacing ${spacingAttr}/></w:pPr>${runsXml}</w:p>`;
}

function makeBulletParaXml(runsXml: string, level = 0): string {
  const ilvl = Math.min(Math.max(level, 0), 2);
  return `<w:p><w:pPr><w:pStyle w:val="List Bullet"/><w:numPr><w:ilvl w:val="${ilvl}"/><w:numId w:val="2"/></w:numPr><w:spacing w:before="0" w:after="100" w:line="276" w:lineRule="auto"/><w:rPr><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="en-US"/></w:rPr></w:pPr>${runsXml}</w:p>`;
}

function makeCellXml(widthDxa: number, paragraphsXml: string): string {
  // 3/4 pt (sz=6) VSS Red borders, white fill, 1mm T/B (57 dxa) x 2mm L/R (113 dxa) padding
  return `<w:tc><w:tcPr><w:tcW w:type="dxa" w:w="${widthDxa}"/><w:tcBorders><w:top w:val="single" w:color="${RED}" w:sz="6" w:space="0" w:shadow="0" w:frame="0"/><w:left w:val="single" w:color="${RED}" w:sz="6" w:space="0" w:shadow="0" w:frame="0"/><w:bottom w:val="single" w:color="${RED}" w:sz="6" w:space="0" w:shadow="0" w:frame="0"/><w:right w:val="single" w:color="${RED}" w:sz="6" w:space="0" w:shadow="0" w:frame="0"/></w:tcBorders><w:shd w:val="clear" w:color="auto" w:fill="FFFFFF"/><w:tcMar><w:top w:type="dxa" w:w="57"/><w:left w:type="dxa" w:w="113"/><w:bottom w:type="dxa" w:w="57"/><w:right w:type="dxa" w:w="113"/></w:tcMar><w:vAlign w:val="top"/></w:tcPr>${paragraphsXml}</w:tc>`;
}

function makeCellParaXml(text: string, center = false, bold = false): string {
  const jc = center ? `<w:jc w:val="center"/>` : "";
  return `<w:p><w:pPr><w:pStyle w:val="Body"/><w:spacing w:before="20" w:after="20" w:line="276" w:lineRule="auto"/>${jc}</w:pPr>${makeRunXml(text, { bold })}</w:p>`;
}

const BLOCK_SELECTOR = "div, p, ul, ol, li, h1, h2, h3, h4, table, section, article, blockquote";

function hasBlockDescendant(el: HTMLElement): boolean {
  return Boolean(el.querySelector(BLOCK_SELECTOR));
}

function listToXml(listEl: HTMLElement, ordered: boolean, level: number, inherited: RunStyle = {}): string {
  let out = "";
  let idx = 0;
  listEl.childNodes.forEach((child) => {
    if (child.nodeType !== Node.ELEMENT_NODE) return;
    const el = child as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (tag === "ul" || tag === "ol") {
      out += listToXml(el, tag === "ol", level + 1, inherited);
      return;
    }
    if (tag !== "li") return;
    idx += 1;

    // Collect inline runs of this <li> (ignoring nested <ul>/<ol>)
    const runsXml = collectInlineRunsXml(el, inherited);
    if (runsXml.trim()) {
      if (ordered) {
        const indent = 360 * (level + 1);
        out += makeBodyParaXml(
          makeRunXml(`${idx}. `, inherited) + runsXml,
          `w:before="0" w:after="200" w:line="276" w:lineRule="auto"`,
          `<w:ind w:left="${indent}" w:hanging="240"/>`
        );
      } else {
        out += makeBulletParaXml(runsXml, level);
      }
    }

    // Recurse into any nested lists inside this <li>
    el.childNodes.forEach((nested) => {
      if (nested.nodeType !== Node.ELEMENT_NODE) return;
      const nEl = nested as HTMLElement;
      const nTag = nEl.tagName.toLowerCase();
      if (nTag === "ul" || nTag === "ol") {
        out += listToXml(nEl, nTag === "ol", level + 1, inherited);
      }
    });
  });
  return out;
}

function tableToXml(tableEl: HTMLElement): string {
  const trs = Array.from(tableEl.querySelectorAll("tr")).filter((tr) => tr.closest("table") === tableEl);
  if (trs.length === 0) return "";
  const directCells = (tr: Element) => Array.from(tr.children).filter((c) => c.tagName === "TH" || c.tagName === "TD");
  const colCount = Math.max(1, ...trs.map((tr) => directCells(tr).length));
  const baseW = Math.floor(CONTENT_W / colCount);
  const colWidths = Array.from({ length: colCount }, (_, i) =>
    i === colCount - 1 ? CONTENT_W - baseW * (colCount - 1) : baseW
  );
  const gridXml = colWidths.map((w) => `<w:gridCol w:w="${w}"/>`).join("");
  const rowsXml = trs
    .map((tr, rIdx) => {
      const cellsList = directCells(tr);
      const cells = Array.from({ length: colCount }, (_, cIdx) => {
        const c = cellsList[cIdx];
        const w = colWidths[cIdx];
        if (!c) {
          return makeCellXml(w, `<w:p><w:pPr><w:pStyle w:val="Body"/><w:spacing w:before="20" w:after="20" w:line="276" w:lineRule="auto"/></w:pPr></w:p>`);
        }
        const isTh = c.tagName.toLowerCase() === "th";
        const txt = (c.textContent || "").trim();
        const runs = makeRunXml(isTh ? txt.toUpperCase() : txt, { bold: isTh });
        const jc = isTh ? `<w:jc w:val="center"/>` : "";
        return makeCellXml(w, `<w:p><w:pPr><w:pStyle w:val="Body"/><w:spacing w:before="20" w:after="20" w:line="276" w:lineRule="auto"/>${jc}</w:pPr>${runs}</w:p>`);
      }).join("");
      const hdr = rIdx === 0 && tr.querySelector("th") ? `<w:tblHeader/>` : "";
      return `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="255" w:hRule="atLeast"/>${hdr}</w:trPr>${cells}</w:tr>`;
    })
    .join("");
  return `<w:tbl><w:tblPr><w:tblW w:w="${CONTENT_W}" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${gridXml}</w:tblGrid>${rowsXml}</w:tbl><w:p><w:pPr><w:pStyle w:val="Body"/><w:spacing w:after="140" w:line="276" w:lineRule="auto"/></w:pPr></w:p>`;
}

function nodesToXml(container: Node, inherited: RunStyle = {}): string {
  let out = "";
  let inlineBuffer = "";

  const flushInline = () => {
    if (inlineBuffer.trim()) {
      out += makeBodyParaXml(inlineBuffer);
    }
    inlineBuffer = "";
  };

  container.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node.textContent || "";
      if (txt.trim() || (inlineBuffer && txt.includes(" "))) {
        inlineBuffer += makeRunXml(txt, inherited);
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === "ul" || tag === "ol") {
      flushInline();
      out += listToXml(el, tag === "ol", 0, inherited);
    } else if (tag === "table") {
      flushInline();
      out += tableToXml(el);
    } else if ((tag === "h1" || tag === "h2" || tag === "h3" || tag === "h4") && !hasBlockDescendant(el)) {
      flushInline();
      const text = (el.textContent || "").trim();
      if (text) {
        out += makeBodyParaXml(
          makeRunXml(text.toUpperCase(), { ...inherited, bold: true, size: 20, color: RED_UPPER }),
          `w:before="180" w:after="80" w:line="276" w:lineRule="auto"`,
          `<w:keepNext/>`
        );
      }
    } else if (hasBlockDescendant(el)) {
      flushInline();
      const nextStyle: RunStyle = {
        bold: inherited.bold || tag === "strong" || tag === "b",
        italic: inherited.italic || tag === "em" || tag === "i",
        strike: inherited.strike || tag === "s" || tag === "strike" || tag === "del",
        size: inherited.size,
      };
      out += nodesToXml(el, nextStyle);
    } else if (tag === "p" || tag === "div" || tag === "li" || tag === "section" || tag === "article" || tag === "blockquote") {
      flushInline();
      const runs = collectInlineRunsXml(el, inherited);
      if (runs.trim()) {
        out += makeBodyParaXml(runs);
      }
    } else {
      inlineBuffer += collectInlineRunsXml(el, inherited);
    }
  });

  flushInline();
  return out;
}

function htmlToDocxBodyXml(bodyHtml: string): string {
  if (typeof window === "undefined" || !bodyHtml.trim()) {
    return makeBulletParaXml(makeRunXml(""));
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${bodyHtml}</div>`, "text/html");
  const root = doc.body.firstElementChild;
  if (!root) return makeBulletParaXml(makeRunXml(""));
  const xml = nodesToXml(root);
  return xml || makeBulletParaXml(makeRunXml(""));
}

function buildBodyInnerXml(data: MomDocData): string {
  const vssParasXml =
    data.vssAttendees.length > 0
      ? data.vssAttendees.map((name) => makeCellParaXml(name)).join("")
      : makeCellParaXml("");

  const extParasXml =
    data.externalAttendees.length > 0
      ? data.externalAttendees.map((name) => makeCellParaXml(name)).join("")
      : makeCellParaXml("");

  const titleXml = `<w:p><w:pPr><w:pStyle w:val="Body"/><w:spacing w:before="0" w:after="80" w:line="276" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>${makeRunXml("MINUTES OF MEETING", { size: 20, bold: true })}</w:p>`;
  const projectXml = `<w:p><w:pPr><w:pStyle w:val="Body"/><w:spacing w:before="0" w:after="260" w:line="276" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>${makeRunXml(`Project : ${data.projectName || ""}`, { size: 20 })}</w:p>`;

  const metaTableXml = `<w:tbl><w:tblPr><w:tblW w:w="${CONTENT_W}" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="2551"/><w:gridCol w:w="7654"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="255" w:hRule="atLeast"/></w:trPr>${makeCellXml(2551, makeCellParaXml("Venue :"))}${makeCellXml(7654, makeCellParaXml(data.venue || ""))}</w:tr><w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="255" w:hRule="atLeast"/></w:trPr>${makeCellXml(2551, makeCellParaXml("Date & Time :"))}${makeCellXml(7654, makeCellParaXml(data.dateTimeLabel || ""))}</w:tr></w:tbl>`;

  const attendeesLabelXml = `<w:p><w:pPr><w:pStyle w:val="Body"/><w:keepNext/><w:spacing w:before="240" w:after="100" w:line="276" w:lineRule="auto"/></w:pPr>${makeRunXml("ATTENDEES", { size: 20, bold: true, color: RED_UPPER })}</w:p>`;

  const attendeesTableXml = `<w:tbl><w:tblPr><w:tblW w:w="${CONTENT_W}" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="5102"/><w:gridCol w:w="5103"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="255" w:hRule="atLeast"/><w:tblHeader/></w:trPr>${makeCellXml(5102, makeCellParaXml("VSS LLP", true, true))}${makeCellXml(5103, makeCellParaXml((data.externalFirm || "CLIENT / EXTERNAL").toUpperCase(), true, true))}</w:tr><w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="1800" w:hRule="atLeast"/></w:trPr>${makeCellXml(5102, vssParasXml)}${makeCellXml(5103, extParasXml)}</w:tr></w:tbl>`;

  const momLabelXml = `<w:p><w:pPr><w:pStyle w:val="Body"/><w:keepNext/><w:spacing w:before="260" w:after="100" w:line="276" w:lineRule="auto"/></w:pPr>${makeRunXml("MINUTES OF MEETING", { size: 20, bold: true, color: RED_UPPER })}</w:p>`;

  const bodyXml = htmlToDocxBodyXml(data.bodyHtml);

  return titleXml + projectXml + metaTableXml + attendeesLabelXml + attendeesTableXml + momLabelXml + bodyXml;
}

export async function buildMomDocxBlob(data: MomDocData): Promise<Blob> {
  const res = await fetch("/templates/mom-template.docx");
  if (!res.ok) {
    throw new Error("Could not load studio MOM template");
  }
  const templateBuf = await res.arrayBuffer();
  const zip = await JSZip.loadAsync(templateBuf);
  const docFile = zip.file("word/document.xml");
  if (!docFile) {
    throw new Error("Invalid MOM template archive");
  }
  const origXml = await docFile.async("string");

  const bodyStartMatch = origXml.match(/^[\s\S]*?<w:body>/);
  const sectPrMatch = origXml.match(/<w:sectPr[\s\S]*?<\/w:sectPr>\s*<\/w:body>\s*<\/w:document>\s*$/);
  if (!bodyStartMatch || !sectPrMatch) {
    throw new Error("Unexpected MOM template XML structure");
  }

  const newXml = bodyStartMatch[0] + buildBodyInnerXml(data) + sectPrMatch[0];
  zip.file("word/document.xml", newXml);

  return zip.generateAsync({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}

export async function downloadMomDocx(data: MomDocData, filename: string): Promise<void> {
  const blob = await buildMomDocxBlob(data);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".docx") ? filename : `${filename}.docx`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface PrintRowItem {
  kind: "bullet" | "numbered" | "heading" | "paragraph" | "table";
  level?: number;
  index?: number;
  tag?: string;
  html: string;
}

export function extractPrintRows(bodyHtml: string): PrintRowItem[] {
  if (typeof window === "undefined" || !bodyHtml.trim()) return [];
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${bodyHtml}</div>`, "text/html");
  const root = doc.body.firstElementChild;
  if (!root) return [];

  const rows: PrintRowItem[] = [];

  const walkList = (listEl: HTMLElement, ordered: boolean, level: number) => {
    let idx = 0;
    listEl.childNodes.forEach((child) => {
      if (child.nodeType !== Node.ELEMENT_NODE) return;
      const el = child as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === "ul" || tag === "ol") {
        walkList(el, tag === "ol", level + 1);
        return;
      }
      if (tag !== "li") return;
      idx += 1;
      const clone = el.cloneNode(true) as HTMLElement;
      clone.querySelectorAll("ul, ol").forEach((n) => n.remove());
      const inner = clone.innerHTML.trim();
      if (inner) {
        rows.push({
          kind: ordered ? "numbered" : "bullet",
          level,
          index: idx,
          html: inner,
        });
      }
      el.childNodes.forEach((nested) => {
        if (nested.nodeType !== Node.ELEMENT_NODE) return;
        const nEl = nested as HTMLElement;
        const nTag = nEl.tagName.toLowerCase();
        if (nTag === "ul" || nTag === "ol") {
          walkList(nEl, nTag === "ol", level + 1);
        }
      });
    });
  };

  const walk = (container: Node) => {
    container.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const txt = (node.textContent || "").trim();
        if (txt) rows.push({ kind: "paragraph", html: escXml(txt) });
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === "ul" || tag === "ol") {
        walkList(el, tag === "ol", 0);
      } else if (tag === "table") {
        rows.push({ kind: "table", html: el.outerHTML });
      } else if ((tag === "h1" || tag === "h2" || tag === "h3" || tag === "h4") && !hasBlockDescendant(el)) {
        if (el.innerHTML.trim()) rows.push({ kind: "heading", tag, html: el.innerHTML });
      } else if (hasBlockDescendant(el)) {
        walk(el);
      } else if (el.innerHTML.trim()) {
        rows.push({ kind: "paragraph", html: el.innerHTML });
      }
    });
  };

  walk(root);
  return rows;
}

export async function downloadBlankMomFormat(): Promise<void> {
  const res = await fetch("/templates/mom-template.docx");
  if (!res.ok) return;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "YYYY-MM-DD_MOM_PROJECT_NAME.docx";
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
