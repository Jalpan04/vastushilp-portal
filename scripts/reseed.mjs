import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DB_PATH = path.join(ROOT, "data", "portal.db");
const UPLOADS_DIR = path.join(ROOT, "data", "uploads");
const SCHEMA_PATH = path.join(ROOT, "src", "lib", "schema.sql");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function saveLocalFile(buffer, originalName, mimeType, category) {
  const dir = path.join(UPLOADS_DIR, category);
  fs.mkdirSync(dir, { recursive: true });
  const ext = path.extname(originalName).replace(/[^a-zA-Z0-9.]/g, "");
  const name = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
  const storageKey = path.posix.join(category, name);
  fs.writeFileSync(path.join(UPLOADS_DIR, storageKey), buffer);
  return { storageKey, originalName, mimeType, sizeBytes: buffer.length };
}

function localIso(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function sampleTextBuffer(text) {
  return Buffer.from(text, "utf8");
}

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));

if (fs.existsSync(UPLOADS_DIR)) {
  fs.rmSync(UPLOADS_DIR, { recursive: true, force: true });
}
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Clear all tables in foreign-key safe order
const tables = [
  "activity_log",
  "studio_events",
  "tenders",
  "bookmarks",
  "announcement_reads",
  "form_attachments",
  "form_submissions",
  "transmittals",
  "drawings",
  "bookings",
  "rooms",
  "files",
  "announcements",
  "pages",
  "sessions",
  "users",
  "settings",
];
for (const t of tables) {
  db.prepare(`DELETE FROM ${t}`).run();
}
try {
  db.prepare("DELETE FROM sqlite_sequence").run();
} catch {}

// 1. Settings
const insertSetting = db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)");
insertSetting.run("guest_handbook_visible", "false");
insertSetting.run("guest_software_visible", "true");
insertSetting.run("signature_address", "'SANGATH', Architect Balkrishna Doshi Marg, Thaltej Opp. TV Tower, Ahmedabad 380054, Gujarat, India");
insertSetting.run("signature_website", "https://www.vssangath.org");

// 2. Users (Admin + Test Architect + Real Partners & Team)
const insertUser = db.prepare(
  `INSERT INTO users (email, name, designation, phone, credentials, role, password_hash)
   VALUES (?, ?, ?, ?, ?, ?, ?)`
);
const defaultPwHash = hashPassword("sangath-staff");

const adminId = Number(
  insertUser.run(
    "admin@vssangath.org",
    "Studio Coordinator",
    "Studio Operations",
    "+91-(0)79-2745 4537",
    "",
    "admin",
    hashPassword("sangath-admin")
  ).lastInsertRowid
);

const jalpanId = Number(
  insertUser.run(
    "architect@vssangath.org",
    "Jalpan Vyas",
    "Architect",
    "",
    "",
    "employee",
    defaultPwHash
  ).lastInsertRowid
);

// Minimal testing accounts (A, R, J, N initials for picker testing; full roster stays in EMPLOYEES.md)
insertUser.run("aalap@vssangath.org", "Aalap Bhavsar", "Architect", "", "", "employee", defaultPwHash);
insertUser.run("rajeev@vssangath.org", "Rajeev Kathpalia", "Partner", "", "", "employee", defaultPwHash);
insertUser.run("neha@vssangath.org", "Neha Makwana", "Architect", "", "", "employee", defaultPwHash);

const rajeevId = jalpanId;
const krunalId = adminId;

// 3. Pages
const insertPage = db.prepare(
  `INSERT INTO pages (slug, title, content, version, visibility, updated_by)
   VALUES (?, ?, ?, ?, ?, ?)`
);
insertPage.run(
  "readme",
  "Portal Readme",
  `## Studio Portal Guide\n\nInternal LAN portal for Vastushilpa SANGATH LLP.\n\n### Access\n- **Guests / Interns:** Onboarding, Internship format, and public documents.\n- **Employees:** Forms, Formats, Meetings, Drawings, Transmittals, and staff files.\n- **Admin:** Submissions review, notices, files, tenders, rooms, and users.`,
  "1.0",
  "guest",
  adminId
);
insertPage.run(
  "onboarding-intern",
  "Intern Onboarding",
  `## Day-1 Checklist\n\n1. Open the portal directly on the studio LAN (no login needed).\n2. Download the Internship Format template.\n3. Read Archicad Standards under Documents -> Architecture.\n4. Ask your project lead for your folder path and sheet codes.`,
  "1.0",
  "guest",
  adminId
);
insertPage.run(
  "onboarding-staff",
  "Staff Onboarding",
  `## Day-1 Checklist\n\n1. Sign in with your \`@vssangath.org\` email.\n2. Configure office printers using the Lineweights guide under Documents -> Architecture.\n3. Review Archicad Standards before starting new project files.\n4. Use Forms for Leave, Reimbursement, and Handover requests.`,
  "1.0",
  "guest",
  adminId
);
insertPage.run(
  "handbook",
  "Employee Handbook",
  `## Studio Hours\nMonday to Friday, 09:30 to 18:30 IST.\n\n## Drawings & Standards\nAlways reserve sheet numbers in the Drawing Register before creating layouts.\n\n## Reimbursements & Leave\nSubmit Travel and Food reimbursements separately under Work -> Forms. Leave applications require Team/Project Leader and General Manager selection.`,
  "1.0",
  "employee",
  adminId
);
insertPage.run(
  "internship-format",
  "Internship Format",
  `## Joining & Log Formats\n\nDownload the blank joining form, weekly log template, and portfolio formatting notes below.`,
  "1.0",
  "guest",
  adminId
);

// 4. Announcements (simple, clean)
const insertNotice = db.prepare(
  `INSERT INTO announcements (title, body, category, pinned, visibility, author_id)
   VALUES (?, ?, ?, ?, ?, ?)`
);
insertNotice.run(
  "Archicad 28 Studio Template Updated",
  "Use the latest template file under Documents -> Architecture -> Archicad Standards for all new project setups.",
  "Software Update",
  1,
  "public",
  adminId
);
insertNotice.run(
  "Friday Studio Review at 16:00",
  "All active project teams meet in the Main Conference Room at 16:00 for the weekly pin-up review.",
  "Studio Notice",
  0,
  "public",
  adminId
);
insertNotice.run(
  "Monthly Reimbursement Submissions",
  "Please submit Travel and Food reimbursements separately under Work -> Forms before the 28th of the month.",
  "Studio Notice",
  0,
  "employee",
  adminId
);

// 5. Rooms & Simple Bookings
const insertRoom = db.prepare("INSERT INTO rooms (name, capacity, equipment) VALUES (?, ?, ?)");
const mainRoomId = Number(insertRoom.run("Main Conference Room", 14, "Projector, Video Call").lastInsertRowid);
const pinupRoomId = Number(insertRoom.run("Studio Pin-Up Room", 10, "Pin-up Wall, Display").lastInsertRowid);

const insertBooking = db.prepare(
  `INSERT INTO bookings (room_id, user_id, title, project_name, organizer_name, start_at, end_at, attendees, notes)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
);
const today = localIso(0);
const tomorrow = localIso(1);
insertBooking.run(mainRoomId, jalpanId, "Design Coordination", "Sample Project A", "Jalpan Vyas", `${today}T10:30`, `${today}T12:00`, 6, "Drawings review");
insertBooking.run(pinupRoomId, adminId, "Concept Pin-Up", "Sample Project B", "Studio Coordinator", `${today}T15:00`, `${today}T16:30`, 8, "Models and boards");
insertBooking.run(mainRoomId, jalpanId, "Client Review", "Sample Project A", "Jalpan Vyas", `${tomorrow}T11:00`, `${tomorrow}T12:30`, 5, "");

// 6. Studio Calendar Events
const insertEvent = db.prepare(
  `INSERT INTO studio_events (title, event_date, event_time, category, color, notes, created_by)
   VALUES (?, ?, ?, ?, ?, ?, ?)`
);
insertEvent.run("Team Review", today, "16:00", "Review", "black", "Main Conference Room", adminId);
insertEvent.run("Submission Deadline", localIso(2), "17:00", "Deadline", "red", "GFC drawing issue", adminId);
insertEvent.run("Site Visit", localIso(3), "10:00", "Studio Event", "green", "Project A site check", jalpanId);
insertEvent.run("Studio Holiday", localIso(5), "", "Holiday", "white", "Office closed", adminId);

// 7. Sample Library Files (1 clean entry per category)
const insertFile = db.prepare(
  `INSERT INTO files (title, description, category, subcategory, version, storage_type, storage_key, original_name, mime_type, size_bytes, visibility, is_current, uploaded_by)
   VALUES (?, ?, ?, ?, ?, 'local', ?, ?, 'text/plain', ?, ?, 1, ?)`
);

const sampleFiles = [
  ["Archicad Template v1.0", "Sample studio template notes", "standard", "Templates", "1.0", "guest", "archicad-template.txt"],
  ["Layer Naming Guide", "Standard layer naming sheet", "standard", "Naming", "1.0", "guest", "layer-naming.txt"],
  ["Base Survey CAD Notes", "Sample survey reference", "reference", "Surveys", "1.0", "employee", "base-survey.txt"],
  ["A1 Pen Set Table", "Standard plot lineweights", "lineweight", "Pen Tables", "1.0", "guest", "a1-pen-table.txt"],
  ["BOQ Blank Sheet", "Sample bill of quantities", "quantity", "BOQ", "1.0", "employee", "boq-template.txt"],
  ["NBC 2016 Checklist", "Sample compliance checklist", "compliance", "NBC", "1.0", "employee", "nbc-checklist.txt"],
  ["Title Block Sheet", "Standard graphic sheet guide", "graphic", "Sheets", "1.0", "guest", "title-block.txt"],
  ["Render Lighting Presets", "Sample visualization notes", "visualization", "Lighting", "1.0", "employee", "render-presets.txt"],
  ["Archicad 28 Setup Guide", "LAN installer guide", "software", "BIM", "28.0", "employee", "archicad-setup.txt"],
  ["Prompt Notes", "Sample studio AI notes", "ai_resource", "Workflows", "1.0", "employee", "ai-prompts.txt"],
  ["Sample Tender BOQ", "Tender package document", "tender", "Packages", "1.0", "employee", "tender-boq.txt"],
  ["Office Printer Guide", "Plotter setup notes", "misc", "Office", "1.0", "guest", "printer-guide.txt"],
  ["Internship Format Pack", "Joining and weekly log notes", "template", "Internship", "1.0", "guest", "internship-pack.txt"],
];

for (const [title, desc, cat, sub, ver, vis, fname] of sampleFiles) {
  const saved = saveLocalFile(sampleTextBuffer(`${title}\n${desc}\n`), fname, "text/plain", cat);
  insertFile.run(title, desc, cat, sub, ver, saved.storageKey, saved.originalName, saved.sizeBytes, vis, adminId);
}

// 8. Form Submissions (1 simple sample per form type)
const insertForm = db.prepare(
  `INSERT INTO form_submissions (ref_no, form_type, title, project_name, author_id, status, revision_note, payload_json, total_amount)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
);

insertForm.run(
  "VS-TRV-2026-001",
  "travel",
  "Travel Reimbursement — Sample Project A",
  "Sample Project A",
  jalpanId,
  "submitted",
  "",
  JSON.stringify({
    reimbursementType: "travel",
    applicantName: "Jalpan Vyas",
    totalKm: 28,
    travelRows: [
      { id: "t1", site_name: "Sample Project A", location: "Ahmedabad", date: today, mode: "Two Wheeler", kilometers: "28", team_leader: "Krunal Suthar", chief_accountant: "" },
    ],
  }),
  0
);

insertForm.run(
  "VS-TRV-2026-002",
  "travel",
  "Food Reimbursement — Sample Project A",
  "Sample Project A",
  jalpanId,
  "approved",
  "",
  JSON.stringify({
    reimbursementType: "food",
    applicantName: "Jalpan Vyas",
    foodRows: [
      { id: "f1", date: localIso(-1), project: "Sample Project A", team_lead: "Krunal Suthar", purpose: "Site visit lunch", amount: "450" },
    ],
  }),
  450
);

insertForm.run(
  "VS-LVE-2026-001",
  "leave",
  "Leave of Absence (2 days) — Family Related",
  "Sample Project A",
  jalpanId,
  "submitted",
  "",
  JSON.stringify({
    applicantName: "Jalpan Vyas",
    designation: "Architect",
    startDate: localIso(4),
    endDate: localIso(5),
    leavingTime: "09:30",
    resumingTime: "09:30",
    days: 2,
    purpose: "Family Related",
    purposes: ["Family Related"],
    otherPurpose: "",
    applicationDate: today,
    handoverTo: "Krunal Suthar, Rajeev Kathpalia",
    signatory1Id: krunalId,
    signatory1Name: "Krunal Suthar",
    signatory1Email: "krunal.suthar@vssangath.org",
    signatory1Status: "pending",
    signatory2Id: rajeevId,
    signatory2Name: "Rajeev Kathpalia",
    signatory2Email: "rajeev.kathpalia@vssangath.org",
    signatory2Status: "pending",
    reason: "",
  }),
  0
);

insertForm.run(
  "VS-HND-2026-001",
  "handover",
  "Project Transfer — Sample Project A",
  "Sample Project A",
  jalpanId,
  "submitted",
  "",
  JSON.stringify({
    track: "Project Transfer",
    effectiveDate: localIso(3),
    recipientId: krunalId,
    recipientName: "Krunal Suthar",
    serverPaths: "\\\\server\\projects\\sample-a\\archicad",
    pendingTasks: "Issue revised ground floor layout.",
    assets: ["External Project Hard Drive"],
  }),
  0
);

insertForm.run(
  "VS-MOM-2026-001",
  "mom",
  "Weekly Design Coordination",
  "Sample Project A",
  jalpanId,
  "submitted",
  "",
  JSON.stringify({
    meetingDate: today,
    location: "Main Conference Room",
    attendees: "Rajeev Kathpalia, Krunal Suthar, Jalpan Vyas",
    bodyHtml: "<h2>Agenda</h2><p>Review ground floor layout and site schedule.</p><h2>Action Items</h2><ul><li>Update section drawing — Jalpan Vyas</li></ul>",
  }),
  0
);

insertForm.run(
  "VS-SNG-2026-001",
  "snag",
  "Ground Floor Finishing Snag",
  "Sample Project A",
  jalpanId,
  "submitted",
  "",
  JSON.stringify({
    zone: "Ground Floor Lobby",
    trade: "Flooring",
    priority: "Medium",
    snagStatus: "Open",
    targetDate: localIso(7),
    defect: "Uneven tile edge near entrance door.",
  }),
  0
);

insertForm.run(
  "VS-SIT-2026-001",
  "site_report",
  "Weekly Site Report",
  "Sample Project A",
  jalpanId,
  "submitted",
  "",
  JSON.stringify({
    visitDate: localIso(-1),
    weather: "Clear",
    workforce: "14",
    progress: "Plinth masonry complete on east bay.",
    bottlenecks: "Window frame sample pending.",
  }),
  0
);

insertForm.run(
  "VS-PRJ-2026-001",
  "project_report",
  "Monthly Project Summary",
  "Sample Project A",
  jalpanId,
  "approved",
  "",
  JSON.stringify({
    summary: "Working drawings in progress.",
    milestones: "Ground floor issued for review.",
    coordination: "Structural comments incorporated.",
  }),
  0
);

// 9. Drawings
const insertDrawing = db.prepare(
  `INSERT INTO drawings (project_name, code, title, discipline, revision, status, last_issued_at, reserved_by)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
);
insertDrawing.run("Sample Project A", "A-101", "Ground Floor Plan", "Architectural", "R1", "Issued", today, jalpanId);
insertDrawing.run("Sample Project A", "A-102", "First Floor Plan", "Architectural", "R0", "WIP", null, jalpanId);
insertDrawing.run("Sample Project A", "S-101", "Foundation Layout", "Structural", "R1", "Issued", localIso(-2), krunalId);
insertDrawing.run("Sample Project B", "A-101", "Site Plan", "Architectural", "R0", "WIP", null, rajeevId);

// 10. Transmittals
const insertTransmittal = db.prepare(
  `INSERT INTO transmittals (transmittal_id, project_name, recipient_name, recipient_firm, issue_date, purpose, direction, drawings_json, notes, created_by)
   VALUES (?, ?, ?, ?, ?, ?, 'outgoing', ?, ?, ?)`
);
insertTransmittal.run(
  "VS-TR-2026-001",
  "Sample Project A",
  "Project Consultant",
  "Structural Consultants",
  today,
  "For Approval",
  JSON.stringify([{ code: "A-101", title: "Ground Floor Plan", revision: "R1", copies: 2 }]),
  "Issued for review.",
  jalpanId
);

// 11. Tenders
const insertTender = db.prepare(
  `INSERT INTO tenders (tender_ref, project_name, title, due_date, estimated_value, vendor_name, status, notes, created_by)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
);
insertTender.run("VS-TND-2026-001", "Sample Project A", "Civil & Masonry Package", localIso(14), 2500000, "ABC Contractors", "Floating", "Bids due in two weeks.", adminId);
insertTender.run("VS-TND-2026-002", "Sample Project B", "Electrical Works", localIso(21), 850000, "", "Draft", "BOQ under review.", adminId);

// 12. Activity Log
const insertLog = db.prepare(
  `INSERT INTO activity_log (actor_id, actor_email, action, entity_type, entity_id, summary)
   VALUES (?, ?, ?, ?, ?, ?)`
);
insertLog.run(adminId, "admin@vssangath.org", "seed", "system", "init", "Seeded admin and architect test accounts with sample data");
insertLog.run(jalpanId, "architect@vssangath.org", "submit", "form", "VS-LVE-2026-001", "Submitted Leave of Absence (2 days)");

console.log("Reseed complete: 2 test users (admin + architect), clean sample data ready.");
