export type ChecklistStatus = "" | "Pending" | "In Progress" | "Done" | "N/A";

export interface HandoverChecklistItemDef {
  id: string;
  section: string;
  description: string;
}

export interface HandoverChecklistEntry {
  recipient: string;
  targetDate: string;
  status: ChecklistStatus;
  verifiedBy: string;
  path: string;
  remarks: string;
}

export interface FileHandoverRow {
  id: string;
  project: string;
  fileType: string;
  fileName: string;
  recipient: string;
  status: ChecklistStatus;
  verifiedBy: string;
  path: string;
}

export interface ProjectStatusRow {
  id: string;
  projectName: string;
  client: string;
  currentStage: string;
  nextMilestone: string;
  dueDate: string;
  keyContacts: string;
  takenOverBy: string;
}

export interface SignoffRow {
  role: string;
  name: string;
  signature: string;
  date: string;
}

export const CHECKLIST_SECTIONS = [
  "Routine Responsibilities & Tasks",
  "Active Projects & Deadlines",
  "Archicad Files & BIM",
  "Digital Assets & Access Control",
  "Physical Assets & Company Property",
  "HR & Accounts",
] as const;

export const CHECKLIST_ITEMS: HandoverChecklistItemDef[] = [
  // Routine Responsibilities & Tasks
  { id: "T01", section: "Routine Responsibilities & Tasks", description: "List of weekly / monthly recurring tasks" },
  { id: "T02", section: "Routine Responsibilities & Tasks", description: "Pending minutes of meetings, emails and follow-ups" },
  { id: "T03", section: "Routine Responsibilities & Tasks", description: "Scheduled meetings and site visits handed over" },

  // Active Projects & Deadlines
  { id: "P01", section: "Active Projects & Deadlines", description: "Summary of current active projects and upcoming work milestones (fill in the Project Status sheet)" },
  { id: "P02", section: "Active Projects & Deadlines", description: "Drawing issue register and revision status, including GFC drawings" },
  { id: "P03", section: "Active Projects & Deadlines", description: "Open site queries, RFIs, snag lists and site visit reports" },
  { id: "P04", section: "Active Projects & Deadlines", description: "Pending coordination with structural, MEP, landscape and other consultants" },
  { id: "P05", section: "Active Projects & Deadlines", description: "Status of statutory approvals and submissions (local authority, fire, environment, RERA as applicable)" },
  { id: "P06", section: "Active Projects & Deadlines", description: "BOQs, tenders, vendor quotations and material sample approvals" },

  // Archicad Files & BIM
  { id: "B01", section: "Archicad Files & BIM", description: "Teamwork: send and receive all changes, release reservations and leave projects on BIMcloud" },
  { id: "B02", section: "Archicad Files & BIM", description: "Save final PLN files and PLA archives with libraries included" },
  { id: "B03", section: "Archicad Files & BIM", description: "Check for missing libraries, hotlinked modules and external references" },
  { id: "B04", section: "Archicad Files & BIM", description: "Layout book, publisher sets, templates and attributes in order" },
  { id: "B05", section: "Archicad Files & BIM", description: "Export latest issued sets to PDF, DWG and IFC as required" },
  { id: "B06", section: "Archicad Files & BIM", description: "Release or return the ArchiCAD licence (software key or cloud licence)" },

  // Digital Assets & Access Control
  { id: "D01", section: "Digital Assets & Access Control", description: "Hand over access codes and password managers (through a secure channel, not in this sheet)" },
  { id: "D02", section: "Digital Assets & Access Control", description: "Organise and move / save essential work files to central shared drives or the assigned team member (Verify list of ArchiCAD drawings, PDF drawings, PPTs and reports as per upload structure; see the File Handover sheet.)" },
  { id: "D03", section: "Digital Assets & Access Control", description: "Client and stakeholder contacts (if any): Introduce the assigned team member to the relevant project stakeholders and key external partners, as required, to facilitate effective coordination and communication throughout the project" },
  { id: "D04", section: "Digital Assets & Access Control", description: "Set email forwarding and auto-reply" },
  { id: "D05", section: "Digital Assets & Access Control", description: "Deactivate email, server, VPN, BIMcloud and other software accounts" },
  { id: "D06", section: "Digital Assets & Access Control", description: "Remove from project messaging groups and client portals" },
  { id: "D07", section: "Digital Assets & Access Control", description: "Return or delete firm files held on personal devices and personal cloud storage" },

  // Physical Assets & Company Property
  { id: "A01", section: "Physical Assets & Company Property", description: "Return official laptop, charger, mouse, etc." },
  { id: "A02", section: "Physical Assets & Company Property", description: "ID card" },
  { id: "A03", section: "Physical Assets & Company Property", description: "Clear and surrender physical filing cabinets / drawers" },
  { id: "A04", section: "Physical Assets & Company Property", description: "Return external hard drives and pen drives" },
  { id: "A05", section: "Physical Assets & Company Property", description: "Return drawing sets, site documents, material samples and library books" },
  { id: "A06", section: "Physical Assets & Company Property", description: "Return office keys, access cards and company SIM, if issued" },
  { id: "A07", section: "Physical Assets & Company Property", description: "Return site equipment (safety gear, laser distance meter, camera, etc.)" },

  // HR & Accounts
  { id: "H01", section: "HR & Accounts", description: "Resignation accepted and notice period confirmed" },
  { id: "H02", section: "HR & Accounts", description: "Leave balance and leave encashment reconciled" },
  { id: "H03", section: "HR & Accounts", description: "Travel reimbursements, advances and other dues cleared" },
  { id: "H04", section: "HR & Accounts", description: "Full and final settlement processed" },
  { id: "H05", section: "HR & Accounts", description: "PF exit date updated against UAN; ESIC, if applicable" },
  { id: "H06", section: "HR & Accounts", description: "Gratuity processed, if eligible" },
  { id: "H07", section: "HR & Accounts", description: "Form 16 / TDS details and forwarding address confirmed" },
  { id: "H08", section: "HR & Accounts", description: "Exit interview completed" },
  { id: "H09", section: "HR & Accounts", description: "Confidentiality and intellectual property obligations acknowledged (including portfolio use of firm work)" },
  { id: "H10", section: "HR & Accounts", description: "Relieving and experience letters issued" },
];

export const DEFAULT_FILE_TYPES = [
  "PLN file",
  "PLA archive",
  "Libraries / templates",
  "PDF drawings",
  "DWG / IFC exports",
  "Render files",
  "Presentations (PPT)",
  "Reports",
  "BOQ / specifications",
  "Minutes and correspondence",
];

export const SIGNOFF_ROLES = [
  "Leaving employee",
  "Successor / recipient",
  "Studio lead",
  "IT / BIM manager",
  "HR",
  "Accounts",
];

export const STATUS_OPTIONS: ChecklistStatus[] = ["", "Pending", "In Progress", "Done", "N/A"];

export function createEmptyEntry(): HandoverChecklistEntry {
  return { recipient: "", targetDate: "", status: "", verifiedBy: "", path: "", remarks: "" };
}

export function createDefaultFileRows(): FileHandoverRow[] {
  return DEFAULT_FILE_TYPES.map((fileType, idx) => ({
    id: `fh-${idx + 1}`,
    project: "",
    fileType,
    fileName: "",
    recipient: "",
    status: "",
    verifiedBy: "",
    path: "",
  }));
}

export function createEmptyProjectRow(id: string): ProjectStatusRow {
  return {
    id,
    projectName: "",
    client: "",
    currentStage: "",
    nextMilestone: "",
    dueDate: "",
    keyContacts: "",
    takenOverBy: "",
  };
}

export function createDefaultSignoffs(): SignoffRow[] {
  return SIGNOFF_ROLES.map((role) => ({ role, name: "", signature: "", date: "" }));
}

// Experience Letter helpers
export type ExperienceFormat = "standard" | "detailed";
export type PronounSet = "he" | "she" | "they";

export interface ExperienceProjectItem {
  id: string;
  name: string;
  page2Name?: string;
  bullets: string[];
  description: string;
}

export function formatOrdinalDate(isoDate: string): string {
  if (!isoDate) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!m) return isoDate;
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return isoDate;
  const month = months[monthIdx];
  const mod100 = day % 100;
  let suffix = "th";
  if (mod100 < 11 || mod100 > 13) {
    if (day % 10 === 1) suffix = "st";
    else if (day % 10 === 2) suffix = "nd";
    else if (day % 10 === 3) suffix = "rd";
  }
  return `${day}${suffix} ${month} ${year}`;
}

export function formatMonthYear(value: string): string {
  const m = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(value.trim());
  if (!m) return value.trim();
  const monthIdx = Number(m[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return value.trim();
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  return `${months[monthIdx]} ${m[1]}`;
}

export function getPronouns(set: PronounSet) {
  if (set === "she") return { subject: "she", subjectCap: "She", object: "her", verb: "was", hasVerb: "has" };
  if (set === "they") return { subject: "they", subjectCap: "They", object: "them", verb: "were", hasVerb: "have" };
  return { subject: "he", subjectCap: "He", object: "him", verb: "was", hasVerb: "has" };
}

export function buildArticle(designation: string): string {
  const clean = designation.trim();
  if (!clean) return "an";
  if (/^(HR|MBA|MFA|MSc|MTech|MArch|FRICS|LLM)\b/.test(clean)) return "an";
  if (/^(uni|use|eu)/i.test(clean)) return "a";
  return /^[aeiou]/i.test(clean) ? "an" : "a";
}
