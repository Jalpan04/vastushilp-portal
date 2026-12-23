import fs from "fs";
import path from "path";
import JSZip from "jszip";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT_DIR = path.join(ROOT, "Templates");
const CV_BASE = path.join(ROOT, "public", "templates", "cv-template.docx");
const MOM_BASE = path.join(ROOT, "public", "templates", "mom-template.docx");

const RED = "A8424D";
const INK = "231F20";
const MUTED = "444444";
const CONTENT_W = 10205; // 180 mm exact content width (A4 Portrait)
const LANDSCAPE_W = 15137; // 267 mm exact content width (A4 Landscape: 297 - 30 mm)

function esc(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function run(text, { bold = false, color = INK, size = 20 } = {}) {
  const bXml = bold ? `<w:b w:val="1"/><w:bCs w:val="1"/>` : `<w:b w:val="0"/><w:bCs w:val="0"/>`;
  return `<w:r><w:rPr><w:rFonts w:ascii="SF Pro Display" w:hAnsi="SF Pro Display" w:cs="SF Pro Display" w:eastAsia="SF Pro Display"/>${bXml}<w:color w:val="${color}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
}

function para(runsXml, { before = 0, after = 80, align = "left", keepNext = false } = {}) {
  const jc = align !== "left" ? `<w:jc w:val="${align}"/>` : "";
  const kn = keepNext ? `<w:keepNext/>` : "";
  return `<w:p><w:pPr>${kn}<w:spacing w:before="${before}" w:after="${after}" w:line="276" w:lineRule="auto"/>${jc}</w:pPr>${runsXml}</w:p>`;
}

function docTitle(title, subtitle = "") {
  let xml = para(run(title.toUpperCase(), { bold: true }), { before: 0, after: subtitle ? 60 : 180, align: "center" });
  if (subtitle) {
    xml += para(run(subtitle), { before: 0, after: 180, align: "center" });
  }
  return xml;
}

function sectionHead(label, before = 200) {
  return para(run(label.toUpperCase(), { bold: true, color: RED }), { before, after: 80, keepNext: true });
}

function cell(widthDxa, contentXml, { bordered = true, vAlign = "center", bottomRuleOnly = false } = {}) {
  let borders;
  if (bottomRuleOnly) {
    borders = `<w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="single" w:sz="6" w:space="0" w:color="${INK}"/><w:right w:val="none"/>`;
  } else if (bordered) {
    borders = `<w:top w:val="single" w:sz="6" w:space="0" w:color="${RED}"/><w:left w:val="single" w:sz="6" w:space="0" w:color="${RED}"/><w:bottom w:val="single" w:sz="6" w:space="0" w:color="${RED}"/><w:right w:val="single" w:sz="6" w:space="0" w:color="${RED}"/>`;
  } else {
    borders = `<w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/>`;
  }
  const pad = bordered
    ? `<w:top w:w="57" w:type="dxa"/><w:left w:w="113" w:type="dxa"/><w:bottom w:w="57" w:type="dxa"/><w:right w:w="113" w:type="dxa"/>`
    : `<w:top w:w="45" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="45" w:type="dxa"/><w:right w:w="80" w:type="dxa"/>`;
  return `<w:tc><w:tcPr><w:tcW w:w="${widthDxa}" w:type="dxa"/><w:tcBorders>${borders}</w:tcBorders><w:shd w:val="clear" w:color="auto" w:fill="FFFFFF"/><w:tcMar>${pad}</w:tcMar><w:vAlign w:val="${vAlign}"/></w:tcPr>${contentXml}</w:tc>`;
}

function cellText(text, { bold = false, color = INK, align = "left" } = {}) {
  const lines = String(text || "").split("\n");
  return lines.map((line) => para(run(line, { bold, color }), { before: 15, after: 15, align })).join("");
}

function row(cellsXml, { minH = 280, isHeader = false } = {}) {
  const hdr = isHeader ? `<w:tblHeader/>` : "";
  return `<w:tr><w:trPr><w:cantSplit/>${hdr}<w:trHeight w:val="${minH}" w:hRule="atLeast"/></w:trPr>${cellsXml}</w:tr>`;
}

function table(cols, rowsXml, { bordered = true } = {}) {
  const total = cols.reduce((a, b) => a + b, 0);
  const grid = cols.map((w) => `<w:gridCol w:w="${w}"/>`).join("");
  const tblBorders = bordered
    ? ""
    : `<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/><w:jc w:val="center"/>${tblBorders}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${rowsXml}</w:tbl>`;
}

function blankRows(cols, count, minH = 340) {
  let out = "";
  for (let i = 0; i < count; i++) {
    out += row(cols.map((w) => cell(w, cellText(""))).join(""), { minH });
  }
  return out;
}

async function writeFromShell(basePath, outName, bodyInnerXml, { landscape = false } = {}) {
  const zip = await JSZip.loadAsync(fs.readFileSync(basePath));
  const docFile = zip.file("word/document.xml");
  const origXml = await docFile.async("string");
  const bodyStartMatch = origXml.match(/^[\s\S]*?<w:body>/);
  const sectPrMatch = origXml.match(/<w:sectPr[\s\S]*?<\/w:sectPr>\s*<\/w:body>\s*<\/w:document>\s*$/);
  if (!bodyStartMatch || !sectPrMatch) {
    throw new Error(`Invalid shell structure in ${basePath}`);
  }
  let sectPr = sectPrMatch[0];
  if (landscape) {
    sectPr = sectPr.replace(
      /<w:pgSz[^>]*\/>/,
      '<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>'
    );
    // Swap double red border extents in header1.xml to landscape (Outer: 289x202mm, Inner: 285x198mm)
    for (const name of Object.keys(zip.files)) {
      if (/word\/header\d+\.xml$/.test(name)) {
        let hdr = await zip.file(name).async("string");
        hdr = hdr.replace(/cx="7272000" cy="10404000"/g, 'cx="10404000" cy="7272000"');
        hdr = hdr.replace(/cx="7128000" cy="10260000"/g, 'cx="10260000" cy="7128000"');
        zip.file(name, hdr);
      }
    }
  }
  zip.file("word/document.xml", bodyStartMatch[0] + bodyInnerXml + sectPr);
  const buf = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  const dest = path.join(OUT_DIR, outName);
  fs.writeFileSync(dest, buf);
  console.log("GENERATED:", dest, landscape ? "(A4 Landscape)" : "(A4 Portrait)", `(${buf.length} bytes)`);
}

// 1. Blank Letterhead
function buildBlankLetterhead() {
  return para(run(""), { before: 0, after: 120 });
}

// 2. Minutes of Meeting (uses MOM shell with List Bullet numbering)
function buildMom() {
  let xml = "";
  xml += docTitle("MINUTES OF MEETING", "Project : ");
  xml += table(
    [2551, 7654],
    row(cell(2551, cellText("Venue :")) + cell(7654, cellText("")), { minH: 300 }) +
      row(cell(2551, cellText("Date & Time :")) + cell(7654, cellText("")), { minH: 300 })
  );
  xml += sectionHead("ATTENDEES", 240);
  xml += table(
    [5102, 5103],
    row(
      cell(5102, cellText("VSS LLP", { bold: true, align: "center" })) +
        cell(5103, cellText("CLIENT / EXTERNAL", { bold: true, align: "center" })),
      { minH: 280, isHeader: true }
    ) +
      row(
        cell(5102, cellText(""), { vAlign: "top" }) + cell(5103, cellText(""), { vAlign: "top" }),
        { minH: 1800 }
      )
  );
  xml += sectionHead("MINUTES OF MEETING", 260);
  // 3 clean native bullet starters using MOM template's numId=2
  for (let i = 0; i < 3; i++) {
    xml += `<w:p><w:pPr><w:pStyle w:val="List Bullet"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="2"/></w:numPr><w:spacing w:before="0" w:after="100" w:line="276" w:lineRule="auto"/><w:rPr><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:pPr>${run("")}</w:p>`;
  }
  return xml;
}

// 3. Curriculum Vitae
function buildCv() {
  let xml = "";
  xml += docTitle("CURRICULUM VITAE", "VSS  |  Vastushilpa Sangath LLP");

  xml += sectionHead("PERSONAL DETAILS", 120);
  const personalLabels = [
    "Name",
    "Firm",
    "Profession",
    "Date of birth",
    "Nationality",
    "Years of experience",
    "Email address",
    "Mobile number",
  ];
  xml += table(
    [3405, 6800],
    personalLabels
      .map((lbl) =>
        row(
          cell(3405, cellText(lbl, { color: MUTED }), { bordered: false }) +
            cell(6800, cellText(""), { bordered: false }),
          { minH: 250 }
        )
      )
      .join(""),
    { bordered: false }
  );

  xml += sectionHead("EDUCATION", 200);
  xml += table([2205, 8000], blankRows([2205, 8000], 3, 300));

  xml += sectionHead("EMPLOYMENT HISTORY", 200);
  xml += table([2205, 8000], blankRows([2205, 8000], 3, 300));

  xml += sectionHead("PROFESSIONAL MEMBERSHIPS", 200);
  xml += table([CONTENT_W], blankRows([CONTENT_W], 2, 280));

  xml += sectionHead("PROJECT EXPERIENCE", 200);
  const pCols = [1405, 2700, 6100];
  xml += table(
    pCols,
    row(
      cell(pCols[0], cellText("YEAR", { bold: true })) +
        cell(pCols[1], cellText("PROJECT CATEGORY", { bold: true })) +
        cell(pCols[2], cellText("PROJECT", { bold: true })),
      { minH: 280, isHeader: true }
    ) + blankRows(pCols, 6, 300)
  );

  xml += sectionHead("BRIEF DESCRIPTION OF YOURSELF", 200);
  xml += table([CONTENT_W], row(cell(CONTENT_W, cellText(""), { vAlign: "top" }), { minH: 1000 }));

  return xml;
}

// 4. Travel Reimbursement Form (A4 Landscape — 267 mm / 15137 dxa content width)
function buildTravelReimbursement() {
  let xml = "";
  xml += docTitle("VASTUSHILPA SANGATH LLP", "VSS LLP TRAVEL REIMBURSEMENT FORM");
  xml += para(run("NAME OF APPLICANT : ", { bold: true }), { before: 20, after: 140 });

  // 7 columns summing to 15137 dxa (267 mm)
  const cols = [2650, 2150, 1850, 2200, 1587, 2350, 2350];
  const headers = [
    "SITE NAME",
    "LOCATION",
    "DATE\n(YY/MM/DD)",
    "MODE OF\nTRANSPORT",
    "KILOMETERS",
    "AUTHORISED BY\nTEAM LEADER",
    "CHIEF\nACCOUNTANT",
  ];
  xml += table(
    cols,
    row(
      cols.map((w, i) => cell(w, cellText(headers[i], { bold: true, align: "center" }))).join(""),
      { minH: 360, isHeader: true }
    ) + blankRows(cols, 9, 360)
  );

  xml += para(
    run(
      "Note : The compensation for the travel shall be in line with the rules and rates prescribed by VSS LLP, which are subject to change and adjustment. It is also to be noted that the rates for compensation for a four wheeler and two wheeler differ. For further information please contact the accounts department."
    ),
    { before: 180, after: 0, align: "center" }
  );
  return xml;
}

// 5. Food Reimbursement Form (A4 Landscape — 267 mm / 15137 dxa content width)
function buildFoodReimbursement() {
  let xml = "";
  xml += docTitle("VASTUSHILPA SANGATH LLP", "VSS LLP FOOD REIMBURSEMENT FORM");
  xml += para(run("NAME OF APPLICANT : ", { bold: true }), { before: 20, after: 140 });

  // 6 columns summing to 15137 dxa (267 mm)
  const cols = [1950, 3400, 2550, 2650, 2587, 2000];
  const headers = [
    "DATE\n(YY/MM/DD)",
    "PROJECT",
    "TEAM LEAD",
    "AUTHORISED BY",
    "BILL / PURPOSE",
    "AMOUNT",
  ];
  const totalSpan = cols[0] + cols[1] + cols[2] + cols[3] + cols[4];
  const totalRow = row(
    `<w:tc><w:tcPr><w:tcW w:w="${totalSpan}" w:type="dxa"/><w:gridSpan w:val="5"/><w:tcBorders><w:top w:val="single" w:sz="6" w:space="0" w:color="${RED}"/><w:left w:val="single" w:sz="6" w:space="0" w:color="${RED}"/><w:bottom w:val="single" w:sz="6" w:space="0" w:color="${RED}"/><w:right w:val="single" w:sz="6" w:space="0" w:color="${RED}"/></w:tcBorders><w:shd w:val="clear" w:color="auto" w:fill="FFFFFF"/><w:tcMar><w:top w:w="57" w:type="dxa"/><w:left w:w="113" w:type="dxa"/><w:bottom w:w="57" w:type="dxa"/><w:right w:w="113" w:type="dxa"/></w:tcMar><w:vAlign w:val="center"/></w:tcPr>${cellText("TOTAL", { bold: true, align: "right" })}</w:tc>` +
      cell(cols[5], cellText("", { bold: true, align: "right" })),
    { minH: 340 }
  );

  xml += table(
    cols,
    row(
      cols.map((w, i) => cell(w, cellText(headers[i], { bold: true, align: "center" }))).join(""),
      { minH: 360, isHeader: true }
    ) +
      blankRows(cols, 9, 360) +
      totalRow
  );
  return xml;
}

// 6. Application for Leave of Absence
function buildLeaveApplication() {
  let xml = "";
  xml += docTitle("VASTUSHILPA SANGATH LLP", "APPLICATION FOR LEAVE OF ABSENCE");

  const cols = [3205, 300, 6700];
  const fieldRow = (label) =>
    row(
      cell(cols[0], cellText(label), { bordered: false }) +
        cell(cols[1], cellText(":", { align: "center" }), { bordered: false }) +
        cell(cols[2], cellText(""), { bordered: false, bottomRuleOnly: true }),
      { minH: 360 }
    );

  const purposeRow = row(
    cell(cols[0], cellText("Purpose of leave"), { bordered: false, vAlign: "top" }) +
      cell(cols[1], cellText(":", { align: "center" }), { bordered: false, vAlign: "top" }) +
      cell(
        cols[2],
        cellText("☐ Social        ☐ Travel        ☐ Religious") +
          cellText("☐ Family Related        ☐ Academic        ☐ Others"),
        { bordered: false, vAlign: "top" }
      ),
    { minH: 520 }
  );

  const blankRuleRow = row(
    cell(cols[0], cellText(""), { bordered: false }) +
      cell(cols[1], cellText(""), { bordered: false }) +
      cell(cols[2], cellText(""), { bordered: false, bottomRuleOnly: true }),
    { minH: 360 }
  );

  xml += table(
    cols,
    [
      fieldRow("Name"),
      fieldRow("Designation / Position"),
      fieldRow("Project"),
      fieldRow("Duration of leave in days"),
      fieldRow("Date and time of leaving"),
      fieldRow("Date and time of resuming"),
      purposeRow,
      blankRuleRow,
      blankRuleRow,
      fieldRow("Date of Application"),
    ].join(""),
    { bordered: false }
  );

  xml += sectionHead("AUTHORISED BY", 460);
  const sigCols = [4600, 1005, 4600];
  xml += table(
    sigCols,
    row(
      cell(sigCols[0], cellText(""), { bordered: false, bottomRuleOnly: true }) +
        cell(sigCols[1], cellText(""), { bordered: false }) +
        cell(sigCols[2], cellText(""), { bordered: false, bottomRuleOnly: true }),
      { minH: 520 }
    ) +
      row(
        cell(sigCols[0], cellText("Team / Project Leader", { color: MUTED }), { bordered: false }) +
          cell(sigCols[1], cellText(""), { bordered: false }) +
          cell(sigCols[2], cellText("General Manager", { color: MUTED }), { bordered: false }),
        { minH: 280 }
      ),
    { bordered: false }
  );
  return xml;
}

// 7. Employee Handover Form
function buildEmployeeHandover() {
  let xml = "";
  xml += docTitle("VASTUSHILPA SANGATH LLP", "EMPLOYEE HANDOVER FORM");

  xml += sectionHead("HANDOVER DETAILS", 120);
  const infoLabels = [
    "Employee Name",
    "Handover Type",
    "Effective Date",
    "Handover To",
    "Primary Project",
  ];
  xml += table(
    [3205, 7000],
    infoLabels
      .map((lbl) =>
        row(
          cell(3205, cellText(lbl, { color: MUTED }), { bordered: false }) +
            cell(7000, cellText(""), { bordered: false, bottomRuleOnly: true }),
          { minH: 300 }
        )
      )
      .join(""),
    { bordered: false }
  );

  xml += sectionHead("SERVER PATHS & FILE LOCATIONS", 220);
  xml += table([CONTENT_W], row(cell(CONTENT_W, cellText(""), { vAlign: "top" }), { minH: 900 }));

  xml += sectionHead("PENDING DELIVERABLES & NOTES", 220);
  xml += table([CONTENT_W], row(cell(CONTENT_W, cellText(""), { vAlign: "top" }), { minH: 1100 }));

  xml += sectionHead("STUDIO ASSETS RETURNED / TRANSFERRED", 220);
  const aCols = [6605, 1800, 1800];
  const assets = [
    "Studio Keys / Main Door Tag",
    "Workstation / Laptop & Charger",
    "External Project Hard Drive",
    "Archicad / Software Dongle",
    "Physical Material Samples / Site Folder",
  ];
  xml += table(
    aCols,
    row(
      cell(aCols[0], cellText("ASSET ITEM", { bold: true })) +
        cell(aCols[1], cellText("RETURNED", { bold: true, align: "center" })) +
        cell(aCols[2], cellText("REMARKS", { bold: true, align: "center" })),
      { minH: 280, isHeader: true }
    ) +
      assets
        .map((item) =>
          row(
            cell(aCols[0], cellText(item)) +
              cell(aCols[1], cellText("☐", { align: "center" })) +
              cell(aCols[2], cellText("")),
            { minH: 300 }
          )
        )
        .join("")
  );

  xml += sectionHead("AUTHORISATION", 320);
  const sigCols = [4600, 1005, 4600];
  xml += table(
    sigCols,
    row(
      cell(sigCols[0], cellText(""), { bordered: false, bottomRuleOnly: true }) +
        cell(sigCols[1], cellText(""), { bordered: false }) +
        cell(sigCols[2], cellText(""), { bordered: false, bottomRuleOnly: true }),
      { minH: 480 }
    ) +
      row(
        cell(sigCols[0], cellText("Handover To / Project Lead", { color: MUTED }), { bordered: false }) +
          cell(sigCols[1], cellText(""), { bordered: false }) +
          cell(sigCols[2], cellText("Studio Administration", { color: MUTED }), { bordered: false }),
        { minH: 280 }
      ),
    { bordered: false }
  );

  return xml;
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  await writeFromShell(CV_BASE, "VSS_Blank_Letterhead.docx", buildBlankLetterhead());
  await writeFromShell(MOM_BASE, "VSS_Minutes_of_Meeting.docx", buildMom());
  await writeFromShell(CV_BASE, "VSS_Curriculum_Vitae.docx", buildCv());
  await writeFromShell(CV_BASE, "VSS_Travel_Reimbursement_Form.docx", buildTravelReimbursement(), { landscape: true });
  await writeFromShell(CV_BASE, "VSS_Food_Reimbursement_Form.docx", buildFoodReimbursement(), { landscape: true });
  await writeFromShell(CV_BASE, "VSS_Leave_Application_Form.docx", buildLeaveApplication());
  await writeFromShell(CV_BASE, "VSS_Employee_Handover_Form.docx", buildEmployeeHandover());
})();
