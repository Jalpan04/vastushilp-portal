import JSZip from "jszip";
import {
  buildArticle,
  CHECKLIST_ITEMS,
  CHECKLIST_SECTIONS,
  createEmptyEntry,
  formatMonthYear,
  formatOrdinalDate,
  getPronouns,
  type ExperienceProjectItem,
  type FileHandoverRow,
  type HandoverChecklistEntry,
  type ProjectStatusRow,
  type PronounSet,
  type SignoffRow,
} from "./deboarding";

const RED = "A8424D";
const INK = "231F20";
const MUTED = "444444";
const CONTENT_W = 10205; // 180 mm exact content width matching mom-template.docx (FORMAT_STANDARDS_VSS.md)

function escXml(str: string): string {
  return (str || "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function runXml(
  text: string,
  opts: { size?: number; bold?: boolean; underline?: boolean; color?: string } = {}
): string {
  const sz = opts.size ?? 20; // 10pt upright SF Pro Display per FORMAT_STANDARDS_VSS.md
  const color = opts.color ?? INK;
  const bXml = opts.bold ? `<w:b w:val="1"/><w:bCs w:val="1"/>` : `<w:b w:val="0"/><w:bCs w:val="0"/>`;
  const iXml = `<w:i w:val="0"/><w:iCs w:val="0"/>`;
  const uXml = opts.underline ? `<w:u w:val="single"/>` : "";
  return `<w:r><w:rPr><w:rFonts w:ascii="SF Pro Display" w:hAnsi="SF Pro Display" w:cs="SF Pro Display" w:eastAsia="SF Pro Display"/>${bXml}${iXml}<w:color w:val="${color}"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>${uXml}</w:rPr><w:t xml:space="preserve">${escXml(text)}</w:t></w:r>`;
}

function tabRunXml(): string {
  return `<w:r><w:tab/></w:r>`;
}

function paraXml(
  runsXml: string,
  opts: {
    align?: "left" | "center" | "right";
    before?: number;
    after?: number;
    line?: number;
    leftIndent?: number;
    hanging?: number;
    keepNext?: boolean;
    keepLines?: boolean;
  } = {}
): string {
  const jc = opts.align ? `<w:jc w:val="${opts.align}"/>` : "";
  const before = opts.before ?? 0;
  const after = opts.after ?? 140;
  const line = opts.line ?? 276;
  const ind =
    opts.leftIndent !== undefined || opts.hanging !== undefined
      ? `<w:ind w:left="${opts.leftIndent ?? 0}"${opts.hanging ? ` w:hanging="${opts.hanging}"` : ""}/>`
      : "";
  const keepNext = opts.keepNext ? `<w:keepNext/>` : "";
  const keepLines = opts.keepLines ? `<w:keepLines/>` : "";
  return `<w:p><w:pPr>${keepNext}${keepLines}<w:spacing w:before="${before}" w:after="${after}" w:line="${line}" w:lineRule="auto"/>${ind}${jc}</w:pPr>${runsXml}</w:p>`;
}

function pageBreakXml(): string {
  return `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
}

export interface ExperienceLetterDocxInput {
  issueDate: string;
  detailIssueDate?: string;
  salutation: string;
  employeeName: string;
  pronouns: PronounSet;
  designation: string;
  fromPeriod: string;
  toPeriod: string;
  projects: ExperienceProjectItem[];
  signatoryName: string;
  signatoryTitle?: string;
}

function buildExperienceLetterBodyXml(data: ExperienceLetterDocxInput): string {
  const p = getPronouns(data.pronouns);
  const article = buildArticle(data.designation);
  const displayName = `${data.salutation} ${data.employeeName.trim() || "[Employee Name]"}`.trim();
  const displayRole = data.designation.trim() || "Architect";
  const displayFrom = formatMonthYear(data.fromPeriod) || "[From Month Year]";
  const displayTo = formatMonthYear(data.toPeriod) || "[To Month Year]";
  const page1Date = formatOrdinalDate(data.issueDate) || "[Issue Date]";
  const page2Date = formatOrdinalDate(data.detailIssueDate || data.issueDate) || page1Date;
  const sigName = data.signatoryName.trim() || "Rajeev Kathpalia";
  const sigTitle = (data.signatoryTitle || "").trim();
  const filledProjects = data.projects.filter((proj) => proj.name.trim());

  let xml = "";

  // ---------------- PAGE 1: EXPERIENCE CERTIFICATE ----------------
  xml += paraXml(runXml(page1Date), { align: "right", before: 80, after: 240 });
  xml += paraXml(runXml("EXPERIENCE CERTIFICATE", { bold: true, underline: true }), {
    align: "center",
    before: 0,
    after: 280,
  });

  xml += paraXml(
    runXml(
      `This is to certify that ${displayName} has worked with our organisation as ${article} ${displayRole} from ${displayFrom} to ${displayTo}.`
    ),
    { after: 200 }
  );

  xml += paraXml(
    runXml(
      `In this period, ${p.subject} ${p.verb} involved with various projects and competitions related to architecture and urban design. We found ${p.object} to be a dedicated, sincere and hardworking individual.`
    ),
    { after: 200 }
  );

  if (filledProjects.length > 0) {
    xml += paraXml(
      runXml(`${p.subjectCap} worked on the following projects during that period:`),
      { after: 160 }
    );

    filledProjects.forEach((proj, idx) => {
      const bullets = proj.bullets.map((b) => b.trim()).filter(Boolean);
      const isLastProject = idx === filledProjects.length - 1;
      xml += paraXml(`${runXml(`${idx + 1}.`)}${tabRunXml()}${runXml(proj.name.trim())}`, {
        leftIndent: 360,
        hanging: 360,
        after: bullets.length > 0 ? 60 : isLastProject ? 100 : 90,
      });
      bullets.forEach((b, bIdx) => {
        const isLastBullet = bIdx === bullets.length - 1;
        xml += paraXml(`${runXml("\u2022")}${tabRunXml()}${runXml(b)}`, {
          leftIndent: 720,
          hanging: 260,
          after: isLastBullet ? (isLastProject ? 100 : 90) : 50,
        });
      });
    });

    xml += paraXml(runXml(""), { after: 80 });
  }

  xml += paraXml(runXml(`We wish ${p.object} all the success in the future.`), {
    after: 120,
  });

  xml += paraXml(runXml(""), { after: 360 });
  xml += paraXml(runXml(sigName), { before: 120, after: sigTitle ? 30 : 0 });
  if (sigTitle) {
    xml += paraXml(runXml(sigTitle, { color: MUTED }), { after: 0 });
  }

  // ---------------- PAGE 2+: WORK EXPERIENCE CERTIFICATE ----------------
  if (filledProjects.length > 0) {
    xml += pageBreakXml();

    xml += paraXml(runXml(page2Date), { align: "right", before: 80, after: 240 });
    xml += paraXml(runXml("WORK EXPERIENCE CERTIFICATE", { bold: true, underline: true }), {
      align: "center",
      before: 0,
      after: 260,
    });

    xml += paraXml(
      runXml(
        `This is to certify that ${displayName} has worked with our organisation as ${article} ${displayRole} from ${displayFrom} to ${displayTo}.`
      ),
      { after: 200 }
    );

    xml += paraXml(
      runXml(
        `During this period, ${p.subject} ${p.hasVerb} been involved with the following projects and architectural competitions:`
      ),
      { after: 180 }
    );

    filledProjects.forEach((proj, idx) => {
      const rawP2Title = ((proj.page2Name || "").trim() || proj.name.trim()).replace(/^Project\s*[–—:-]\s*/i, "");
      const descLines = (proj.description || "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const isLastProject = idx === filledProjects.length - 1;

      xml += paraXml(`${runXml(`${idx + 1}.`, { bold: true })}${tabRunXml()}${runXml(rawP2Title, { bold: true })}`, {
        leftIndent: 360,
        hanging: 360,
        before: 40,
        after: descLines.length > 0 ? 50 : isLastProject ? 220 : 120,
        keepNext: descLines.length > 0,
      });

      descLines.forEach((line, lIdx) => {
        const isLastLine = lIdx === descLines.length - 1;
        xml += paraXml(runXml(line), {
          leftIndent: 360,
          after: isLastLine ? (isLastProject ? 100 : 130) : 50,
          keepLines: true,
        });
      });
    });

    xml += paraXml(runXml(""), { after: 80 });

    xml += paraXml(
      runXml(
        `We found ${p.object} to be a dedicated, hardworking, responsible and reliable team member.`
      ),
      { after: 140 }
    );

    xml += paraXml(runXml(`We wish ${p.object} all the success in the future.`), {
      after: 120,
    });

    xml += paraXml(runXml(""), { after: 360 });
    xml += paraXml(runXml(sigName), { before: 120, after: sigTitle ? 30 : 0 });
    if (sigTitle) {
      xml += paraXml(runXml(sigTitle, { color: MUTED }), { after: 0 });
    }
  }

  return xml;
}

// Handover Checklist Word Export helpers (FORMAT_STANDARDS_VSS.md)
function cellXml(widthDxa: number, text: string, bold = false, color = INK): string {
  const borders = `<w:top w:val="single" w:sz="6" w:space="0" w:color="${RED}"/><w:left w:val="single" w:sz="6" w:space="0" w:color="${RED}"/><w:bottom w:val="single" w:sz="6" w:space="0" w:color="${RED}"/><w:right w:val="single" w:sz="6" w:space="0" w:color="${RED}"/>`;
  const pad = `<w:top w:w="57" w:type="dxa"/><w:left w:w="113" w:type="dxa"/><w:bottom w:w="57" w:type="dxa"/><w:right w:w="113" w:type="dxa"/>`;
  const lines = (text || "").split(/\r?\n/);
  const pXml = lines
    .map(
      (line) =>
        `<w:p><w:pPr><w:spacing w:before="20" w:after="20" w:line="276" w:lineRule="auto"/></w:pPr>${runXml(line, { size: 20, bold, color })}</w:p>`
    )
    .join("");
  return `<w:tc><w:tcPr><w:tcW w:w="${widthDxa}" w:type="dxa"/><w:tcBorders>${borders}</w:tcBorders><w:shd w:val="clear" w:color="auto" w:fill="FFFFFF"/><w:tcMar>${pad}</w:tcMar><w:vAlign w:val="center"/></w:tcPr>${pXml}</w:tc>`;
}

function tableXml(cols: number[], rows: Array<{ cells: string[]; header?: boolean; boldCols?: number[] }>): string {
  const total = cols.reduce((a, b) => a + b, 0);
  const grid = cols.map((w) => `<w:gridCol w:w="${w}"/>`).join("");
  const rowsXml = rows
    .map((r) => {
      const hdr = r.header ? `<w:tblHeader/>` : "";
      const tds = r.cells
        .map((c, idx) => cellXml(cols[idx], c, Boolean(r.header || r.boldCols?.includes(idx))))
        .join("");
      return `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="220" w:hRule="atLeast"/>${hdr}</w:trPr>${tds}</w:tr>`;
    })
    .join("");
  return `<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${rowsXml}</w:tbl>`;
}

export interface HandoverChecklistDocxInput {
  details: {
    employeeName: string;
    employeeId: string;
    department: string;
    designation: string;
    studioLead: string;
    successor: string;
    dateOfJoining: string;
    dateOfResignation: string;
    lastWorkingDay: string;
    handoverDate: string;
    personalEmail: string;
    personalMobile: string;
    overallStatus: string;
  };
  closedCount: number;
  entries: Record<string, HandoverChecklistEntry>;
  fileRows: FileHandoverRow[];
  projectRows: ProjectStatusRow[];
  signoffs: SignoffRow[];
}

function buildChecklistBodyXml(data: HandoverChecklistDocxInput): string {
  const d = data.details;
  let xml = "";

  xml += paraXml(runXml("EMPLOYEE HANDOVER CHECKLIST", { size: 20, bold: true }), {
    align: "center",
    after: 180,
  });

  xml += paraXml(runXml("EMPLOYEE DETAILS", { size: 20, bold: true, color: RED }), {
    keepNext: true,
    before: 80,
    after: 70,
  });

  xml += tableXml(
    [2200, 2902, 2200, 2903],
    [
      { cells: ["Leaving employee name", d.employeeName || "—", "Employee ID", d.employeeId || "—"], boldCols: [0, 2] },
      { cells: ["Department", d.department || "—", "Designation", d.designation || "—"], boldCols: [0, 2] },
      { cells: ["Studio lead name", d.studioLead || "—", "Handover to (successor)", d.successor || "—"], boldCols: [0, 2] },
      { cells: ["Date of joining", d.dateOfJoining || "—", "Date of resignation", d.dateOfResignation || "—"], boldCols: [0, 2] },
      { cells: ["Last working day", d.lastWorkingDay || "—", "Handover date", d.handoverDate || "—"], boldCols: [0, 2] },
      { cells: ["Personal email", d.personalEmail || "—", "Personal mobile", d.personalMobile || "—"], boldCols: [0, 2] },
      {
        cells: [
          "Overall status",
          d.overallStatus || "—",
          "Checklist progress",
          `${data.closedCount} of ${CHECKLIST_ITEMS.length} items closed`,
        ],
        boldCols: [0, 2],
      },
    ]
  );

  for (const section of CHECKLIST_SECTIONS) {
    xml += paraXml(runXml(section.toUpperCase(), { size: 20, bold: true, color: RED }), {
      keepNext: true,
      before: 180,
      after: 70,
    });
    const items = CHECKLIST_ITEMS.filter((i) => i.section === section);
    xml += tableXml(
      [620, 3885, 1300, 1050, 950, 1100, 1300],
      [
        {
          header: true,
          cells: ["ID", "Task Description", "Recipient", "Target", "Status", "Verified", "Path / Remarks"],
        },
        ...items.map((item) => {
          const row = data.entries[item.id] || createEmptyEntry();
          return {
            cells: [
              item.id,
              item.description,
              row.recipient || "",
              row.targetDate || "",
              row.status || "",
              row.verifiedBy || "",
              [row.path, row.remarks].filter(Boolean).join(" | "),
            ],
          };
        }),
      ]
    );
  }

  xml += paraXml(
    runXml(
      "I confirm that the work, files, access and property listed above have been handed over. N/A means not applicable."
    ),
    { keepNext: true, before: 200, after: 80 }
  );

  xml += tableXml(
    [2200, 2800, 3405, 1800],
    [
      { header: true, cells: ["Role", "Name", "Signature", "Date"] },
      ...data.signoffs.map((s) => ({
        cells: [s.role, s.name || "", s.signature || "", s.date || ""],
        boldCols: [0],
      })),
    ]
  );

  const nonEmptyFiles = data.fileRows.filter(
    (r) => r.project.trim() || r.fileName.trim() || r.recipient.trim() || r.status || r.path.trim()
  );
  if (nonEmptyFiles.length > 0) {
    xml += pageBreakXml();
    xml += paraXml(runXml("FILE HANDOVER", { size: 20, bold: true, color: RED }), {
      keepNext: true,
      after: 80,
    });
    xml += tableXml(
      [1500, 1500, 1600, 1300, 950, 1200, 2155],
      [
        {
          header: true,
          cells: ["Project / Misc.", "File Type", "File Name", "Recipient", "Status", "Verified", "Path / Links"],
        },
        ...nonEmptyFiles.map((r) => ({
          cells: [r.project, r.fileType, r.fileName, r.recipient, r.status, r.verifiedBy, r.path],
        })),
      ]
    );
  }

  const nonEmptyProjects = data.projectRows.filter(
    (r) =>
      r.projectName.trim() ||
      r.client.trim() ||
      r.currentStage.trim() ||
      r.nextMilestone.trim() ||
      r.takenOverBy.trim()
  );
  if (nonEmptyProjects.length > 0) {
    xml += paraXml(runXml("PROJECT STATUS", { size: 20, bold: true, color: RED }), {
      keepNext: true,
      before: 220,
      after: 80,
    });
    xml += tableXml(
      [1500, 1300, 1150, 2200, 1050, 1755, 1250],
      [
        {
          header: true,
          cells: ["Project Name", "Client", "Stage", "Next Milestone / Pending", "Due Date", "Key Contacts", "Taken Over By"],
        },
        ...nonEmptyProjects.map((r) => ({
          cells: [r.projectName, r.client, r.currentStage, r.nextMilestone, r.dueDate, r.keyContacts, r.takenOverBy],
        })),
      ]
    );
  }

  return xml;
}

async function renderWithVssTemplate(bodyXml: string, filename: string): Promise<void> {
  const res = await fetch("/templates/mom-template.docx");
  if (!res.ok) throw new Error("Could not load VSS letterhead template");
  const zip = await JSZip.loadAsync(await res.arrayBuffer());
  const docFile = zip.file("word/document.xml");
  if (!docFile) throw new Error("Invalid Word template archive");

  const origXml = await docFile.async("string");
  const bodyStartMatch = origXml.match(/^[\s\S]*?<w:body>/);
  const sectPrMatch = origXml.match(/<w:sectPr[\s\S]*?<\/w:sectPr>\s*<\/w:body>\s*<\/w:document>\s*$/);
  if (!bodyStartMatch || !sectPrMatch) {
    throw new Error("Unexpected Word template structure");
  }

  zip.file("word/document.xml", bodyStartMatch[0] + bodyXml + sectPrMatch[0]);
  const blob = await zip.generateAsync({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadExperienceLetterDocx(data: ExperienceLetterDocxInput): Promise<void> {
  const slug = (data.employeeName || "Employee").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "") || "Employee";
  await renderWithVssTemplate(buildExperienceLetterBodyXml(data), `VSS_Experience_Letter_${slug}.docx`);
}

export async function downloadHandoverChecklistDocx(data: HandoverChecklistDocxInput): Promise<void> {
  const slug = (data.details.employeeName || "Employee").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "") || "Employee";
  await renderWithVssTemplate(buildChecklistBodyXml(data), `VSS_Handover_Checklist_${slug}.docx`);
}
