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

const RED = "b64756";
const INK = "231f20";
const INK_UPPER = "231F20";

function escXml(str: string): string {
  return str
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
}

function makeRunXml(text: string, style: RunStyle = {}): string {
  const sz = style.size ?? 20;
  const bXml = style.bold ? `<w:b w:val="1"/><w:bCs w:val="1"/>` : "";
  const iXml = style.italic ? `<w:i w:val="1"/><w:iCs w:val="1"/>` : "";
  const sXml = style.strike ? `<w:strike w:val="1"/>` : "";
  return `<w:r><w:rPr><w:rFonts w:ascii="SF Pro" w:hAnsi="SF Pro" w:cs="SF Pro" w:eastAsia="SF Pro"/>${bXml}${iXml}${sXml}<w:outline w:val="0"/><w:color w:val="${INK}"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/><w:rtl w:val="0"/><w:lang w:val="en-US"/><w14:textFill><w14:solidFill><w14:srgbClr w14:val="${INK_UPPER}"/></w14:solidFill></w14:textFill></w:rPr><w:t xml:space="preserve">${escXml(text)}</w:t></w:r>`;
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
    size:
      tag === "h1"
        ? 28
        : tag === "h2"
          ? 24
          : tag === "h3"
            ? 22
            : style.size,
  };
  let out = "";
  el.childNodes.forEach((child) => {
    out += collectInlineRunsXml(child, next);
  });
  return out;
}

function makeBodyParaXml(runsXml: string, spacingAttr = `w:before="0" w:after="200"`, extraPpr = ""): string {
  return `<w:p><w:pPr><w:pStyle w:val="Body"/><w:spacing ${spacingAttr}/>${extraPpr}</w:pPr>${runsXml}</w:p>`;
}

function makeBulletParaXml(runsXml: string, level = 0): string {
  const ilvl = Math.min(Math.max(level, 0), 2);
  return `<w:p><w:pPr><w:pStyle w:val="List Bullet"/><w:numPr><w:ilvl w:val="${ilvl}"/><w:numId w:val="2"/></w:numPr><w:rPr><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="en-US"/></w:rPr></w:pPr>${runsXml}</w:p>`;
}

function makeCellXml(widthDxa: number, paragraphsXml: string): string {
  return `<w:tc><w:tcPr><w:tcW w:type="dxa" w:w="${widthDxa}"/><w:tcBorders><w:top w:val="single" w:color="${RED}" w:sz="6" w:space="0" w:shadow="0" w:frame="0"/><w:left w:val="single" w:color="${RED}" w:sz="6" w:space="0" w:shadow="0" w:frame="0"/><w:bottom w:val="single" w:color="${RED}" w:sz="6" w:space="0" w:shadow="0" w:frame="0"/><w:right w:val="single" w:color="${RED}" w:sz="6" w:space="0" w:shadow="0" w:frame="0"/></w:tcBorders><w:shd w:val="clear" w:color="auto" w:fill="auto"/><w:tcMar><w:top w:type="dxa" w:w="80"/><w:left w:type="dxa" w:w="80"/><w:bottom w:type="dxa" w:w="80"/><w:right w:type="dxa" w:w="80"/></w:tcMar><w:vAlign w:val="top"/></w:tcPr>${paragraphsXml}</w:tc>`;
}

function makeCellParaXml(text: string, center = false): string {
  const jc = center ? `<w:jc w:val="center"/>` : "";
  return `<w:p><w:pPr><w:pStyle w:val="Body"/><w:spacing w:before="40" w:after="40"/>${jc}</w:pPr>${makeRunXml(text)}</w:p>`;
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
          `w:before="0" w:after="200"`,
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
  const trs = Array.from(tableEl.querySelectorAll("tr"));
  if (trs.length === 0) return "";
  const colCount = Math.max(1, ...trs.map((tr) => tr.querySelectorAll("th, td").length));
  const colW = Math.floor(10100 / colCount);
  const gridXml = Array.from({ length: colCount }, () => `<w:gridCol w:w="${colW}"/>`).join("");
  const rowsXml = trs
    .map((tr) => {
      const cells = Array.from(tr.querySelectorAll("th, td"))
        .map((c) => {
          const isTh = c.tagName.toLowerCase() === "th";
          const runs = makeRunXml((c.textContent || "").trim(), { bold: isTh });
          const jc = isTh ? `<w:jc w:val="center"/>` : "";
          return makeCellXml(colW, `<w:p><w:pPr><w:pStyle w:val="Body"/><w:spacing w:before="40" w:after="40"/>${jc}</w:pPr>${runs}</w:p>`);
        })
        .join("");
      return `<w:tr><w:trPr><w:trHeight w:val="255" w:hRule="atLeast"/></w:trPr>${cells}</w:tr>`;
    })
    .join("");
  return `<w:tbl><w:tblPr><w:tblW w:w="10100" w:type="dxa"/><w:jc w:val="center"/><w:tblInd w:w="108" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${gridXml}</w:tblGrid>${rowsXml}</w:tbl><w:p><w:pPr><w:pStyle w:val="Body"/><w:spacing w:after="160"/></w:pPr></w:p>`;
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
      if (txt.trim()) {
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
    } else if (tag === "h1" && !hasBlockDescendant(el)) {
      flushInline();
      const text = (el.textContent || "").trim();
      if (text) out += makeBodyParaXml(makeRunXml(text, { ...inherited, bold: true, size: 28 }), `w:before="200" w:after="120"`);
    } else if (tag === "h2" && !hasBlockDescendant(el)) {
      flushInline();
      const text = (el.textContent || "").trim();
      if (text) out += makeBodyParaXml(makeRunXml(text, { ...inherited, bold: true, size: 24 }), `w:before="160" w:after="100"`);
    } else if ((tag === "h3" || tag === "h4") && !hasBlockDescendant(el)) {
      flushInline();
      const text = (el.textContent || "").trim();
      if (text) out += makeBodyParaXml(makeRunXml(text, { ...inherited, bold: true, size: 22 }), `w:before="120" w:after="80"`);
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

  const titleXml = `<w:p><w:pPr><w:pStyle w:val="Body"/><w:spacing w:after="160"/><w:jc w:val="center"/></w:pPr>${makeRunXml("MINUTES OF MEETING", { size: 24 })}</w:p>`;
  const projectXml = `<w:p><w:pPr><w:pStyle w:val="Body"/><w:spacing w:after="400"/><w:jc w:val="center"/></w:pPr>${makeRunXml(`Project : ${data.projectName || ""}`, { size: 20 })}</w:p>`;

  const metaTableXml = `<w:tbl><w:tblPr><w:tblW w:w="10100" w:type="dxa"/><w:jc w:val="center"/><w:tblInd w:w="108" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:color="ffffff" w:sz="8" w:space="0" w:shadow="0" w:frame="0"/><w:left w:val="single" w:color="ffffff" w:sz="8" w:space="0" w:shadow="0" w:frame="0"/><w:bottom w:val="single" w:color="ffffff" w:sz="8" w:space="0" w:shadow="0" w:frame="0"/><w:right w:val="single" w:color="ffffff" w:sz="8" w:space="0" w:shadow="0" w:frame="0"/><w:insideH w:val="single" w:color="ffffff" w:sz="8" w:space="0" w:shadow="0" w:frame="0"/><w:insideV w:val="single" w:color="ffffff" w:sz="8" w:space="0" w:shadow="0" w:frame="0"/></w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="2600"/><w:gridCol w:w="7500"/></w:tblGrid><w:tr><w:trPr><w:trHeight w:val="255" w:hRule="atLeast"/></w:trPr>${makeCellXml(2600, makeCellParaXml("Venue :"))}${makeCellXml(7500, makeCellParaXml(data.venue || ""))}</w:tr><w:tr><w:trPr><w:trHeight w:val="255" w:hRule="atLeast"/></w:trPr>${makeCellXml(2600, makeCellParaXml("Date & Time :"))}${makeCellXml(7500, makeCellParaXml(data.dateTimeLabel || ""))}</w:tr></w:tbl>`;

  const spacer1Xml = `<w:p><w:pPr><w:pStyle w:val="Body"/><w:widowControl w:val="0"/><w:spacing w:after="400" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr></w:p>`;
  const attendeesLabelXml = `<w:p><w:pPr><w:pStyle w:val="Body"/><w:spacing w:before="360" w:after="160"/></w:pPr>${makeRunXml("ATTENDEES", { size: 20 })}</w:p>`;

  const attendeesTableXml = `<w:tbl><w:tblPr><w:tblW w:w="10100" w:type="dxa"/><w:jc w:val="center"/><w:tblInd w:w="108" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:color="ffffff" w:sz="8" w:space="0" w:shadow="0" w:frame="0"/><w:left w:val="single" w:color="ffffff" w:sz="8" w:space="0" w:shadow="0" w:frame="0"/><w:bottom w:val="single" w:color="ffffff" w:sz="8" w:space="0" w:shadow="0" w:frame="0"/><w:right w:val="single" w:color="ffffff" w:sz="8" w:space="0" w:shadow="0" w:frame="0"/><w:insideH w:val="single" w:color="ffffff" w:sz="8" w:space="0" w:shadow="0" w:frame="0"/><w:insideV w:val="single" w:color="ffffff" w:sz="8" w:space="0" w:shadow="0" w:frame="0"/></w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="5040"/><w:gridCol w:w="5060"/></w:tblGrid><w:tr><w:trPr><w:trHeight w:val="255" w:hRule="atLeast"/></w:trPr>${makeCellXml(5040, makeCellParaXml("VSS LLP", true))}${makeCellXml(5060, makeCellParaXml(data.externalFirm || "CLIENT / EXTERNAL", true))}</w:tr><w:tr><w:trPr><w:trHeight w:val="2151" w:hRule="atLeast"/></w:trPr>${makeCellXml(5040, vssParasXml)}${makeCellXml(5060, extParasXml)}</w:tr></w:tbl>`;

  const spacer2Xml = `<w:p><w:pPr><w:pStyle w:val="Body"/><w:widowControl w:val="0"/><w:spacing w:before="360" w:after="160" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr></w:p>`;
  const momLabelXml = `<w:p><w:pPr><w:pStyle w:val="Body"/><w:spacing w:before="360" w:after="160"/></w:pPr>${makeRunXml("MINUTES OF MEETING", { size: 20 })}</w:p>`;

  const bodyXml = htmlToDocxBodyXml(data.bodyHtml);

  return titleXml + projectXml + metaTableXml + spacer1Xml + attendeesLabelXml + attendeesTableXml + spacer2Xml + momLabelXml + bodyXml;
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
  URL.revokeObjectURL(url);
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
  URL.revokeObjectURL(url);
}
