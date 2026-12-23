import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { hashPassword } from "./crypto";
import { storage } from "./storage";

let dbInstance: Database.Database | null = null;

export function getDbPath(): string {
  const configured = process.env.SQLITE_PATH || path.join(process.cwd(), "data", "portal.db");
  const abs = path.resolve(configured);
  const dir = path.dirname(abs);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return abs;
}

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;
  const dbPath = getDbPath();
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");

  const schemaPath = path.join(process.cwd(), "src", "lib", "schema.sql");
  if (fs.existsSync(schemaPath)) {
    db.exec(fs.readFileSync(schemaPath, "utf8"));
  }

  seedIfEmpty(db);
  dbInstance = db;
  return db;
}

export function logActivity(
  actor: { id?: number | null; email?: string } | null,
  action: string,
  entityType: string,
  entityId: string | number,
  summary: string
): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO activity_log (actor_id, actor_email, action, entity_type, entity_id, summary)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(actor?.id ?? null, actor?.email ?? "system", action, entityType, String(entityId), summary);
}

function seedIfEmpty(db: Database.Database): void {
  const userCount = (db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number }).c;
  if (userCount === 0) {
    const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@vssangath.org").toLowerCase();
    const adminPw = process.env.SEED_ADMIN_PASSWORD || "sangath-admin";
    const adminName = process.env.SEED_ADMIN_NAME || "Studio Coordinator";

    const empEmail = (process.env.SEED_EMPLOYEE_EMAIL || "architect@vssangath.org").toLowerCase();
    const empPw = process.env.SEED_EMPLOYEE_PASSWORD || "sangath-staff";
    const empName = process.env.SEED_EMPLOYEE_NAME || "Jalpan Vyas";

    const insertUser = db.prepare(
      `INSERT INTO users (email, name, designation, phone, credentials, role, password_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    const adminInfo = insertUser.run(
      adminEmail,
      adminName,
      "Studio Operations Manager",
      "+91-(0)79-2745 4537",
      "Vastushilpa SANGATH LLP",
      "admin",
      hashPassword(adminPw)
    );
    const empInfo = insertUser.run(
      empEmail,
      empName,
      "Senior Architect",
      "+91-(0)79-2745 4539",
      "B.Arch, CEPT",
      "employee",
      hashPassword(empPw)
    );

    const adminId = Number(adminInfo.lastInsertRowid);
    const empId = Number(empInfo.lastInsertRowid);

    // Seed Rooms
    const insertRoom = db.prepare("INSERT OR IGNORE INTO rooms (name, capacity, equipment) VALUES (?, ?, ?)");
    const mainRoom = insertRoom.run(
      "Main Conference Room",
      14,
      "4K Projector, Video Conferencing Bar, Pin-up Wall"
    );
    insertRoom.run(
      "Studio Review Room",
      8,
      "Large Drawing Table, Display Monitor, Tracing Rack"
    );

    // Seed Sample Booking (today 14:00 - 15:30)
    const today = new Date().toISOString().slice(0, 10);
    db.prepare(
      `INSERT INTO bookings (room_id, user_id, title, project_name, organizer_name, start_at, end_at, attendees, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      Number(mainRoom.lastInsertRowid),
      empId,
      "Schematic Design Pin-Up",
      "Ahmedabad Civic Pavilion",
      empName,
      `${today}T14:00`,
      `${today}T15:30`,
      8,
      "Bring printed A1 sections and material samples."
    );

    // Seed Settings
    const setSetting = db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)");
    setSetting.run("guest_downloads_enabled", "true");
    setSetting.run("guest_software_catalog_visible", "true");
    setSetting.run("studio_domain", process.env.STUDIO_EMAIL_DOMAIN || "vssangath.org");
    setSetting.run(
      "signature_address",
      "'SANGATH', Architect Balkrishna Doshi Marg, Thaltej Opp. TV Tower, Ahmedabad 380054, Gujarat, India"
    );
    setSetting.run("signature_phone", "+91-(0)79-2745 4537/39");
    setSetting.run("signature_email", "vsc@sangath.org");
    setSetting.run("signature_website", "https://www.vssangath.org");

    // Seed Announcements
    const insertAnn = db.prepare(
      `INSERT INTO announcements (title, body, category, pinned, visibility, author_id)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    insertAnn.run(
      "Archicad 28 Studio Template v3.2 Released",
      "All new projects starting this quarter must use the v3.2 studio template. Existing projects can continue downloading v3.1 from the Standards archive.",
      "Software Update",
      1,
      "public",
      adminId
    );
    insertAnn.run(
      "Friday Studio Review Schedule",
      "Weekly pin-up reviews run from 16:00 to 18:00 in the Main Conference Room. Book slots early if you need consultant video-call equipment.",
      "Studio Notice",
      0,
      "public",
      adminId
    );
    insertAnn.run(
      "Monthly Reimbursement & Site Claim Cutoff",
      "Submit all travel, food, and site-visit reimbursement claims with scanned receipts by the 28th of the month so accounts can process settlements together.",
      "Studio Notice",
      0,
      "employee",
      adminId
    );

    // Seed Living Pages
    const insertPage = db.prepare(
      `INSERT OR REPLACE INTO pages (slug, title, content, version, visibility, updated_by)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    insertPage.run(
      "readme",
      "Portal Readme & User Manual",
      `## Welcome to the Sangath Studio Portal\n\nThis internal portal runs on the office LAN at \`portal.sangath.local:3000\`. Every workstation lands in a Guest session automatically so interns and visitors can browse onboarding, internship formats, and approved general standards without a login wall.\n\n### File Organization\n- **Local LAN Storage:** Heavy installers, Archicad templates, visualization packs, and CAD/BIM backgrounds live directly on the office server for fast downloads.\n- **Cloud-Linked Documents:** When external internet is unavailable, a quiet status banner notifies you while all local files, forms, and room bookings remain operational.\n\n### Conference Room Rules\n- Employees book, edit, and cancel their own slots.\n- Overlapping bookings are strictly blocked at submission.\n- Admins may override a slot for urgent partner meetings and will record a reason for the displaced organizer.\n\n### Support\nContact Studio Operations (\`${adminEmail}\` or \`vsc@sangath.org\`, +91-(0)79-2745 4537/39) for missing files, new email access, or booking overrides.`,
      "1.0",
      "guest",
      adminId
    );
    insertPage.run(
      "onboarding-staff",
      "Permanent Staff Onboarding",
      `## Day-1 Studio Setup (Staff)\n\n1. Request your \`@vssangath.org\` email activation from Studio Operations.\n2. Sign in to the portal to unlock the Employee Handbook, Email Signature Generator, and Studio Forms.\n3. Configure the A3/A1 studio plotters using the Lineweights guide under Documents -> Architecture.\n4. Review the Archicad 28 template v3.2 and naming conventions before creating project folders.\n5. Follow server folder etiquette: never store active CAD files on your local Desktop.\n6. Reserve sheet codes inside the Drawing Register and log outgoing sets in Transmittals.`,
      "1.3",
      "guest",
      adminId
    );
    insertPage.run(
      "onboarding-intern",
      "Intern Onboarding Track",
      `## Day-1 Setup (Interns)\n\n1. No official email is needed to start—open this portal directly as a Guest.\n2. Download the **Internship Format** package for joining forms, weekly log templates, and portfolio guidelines.\n3. Read the **VSS Archicad Standards** summary for layer combinations, pen sets, and file naming.\n4. Check the Conference Room schedule (read-only) before studio reviews.\n5. Ask your project lead for the assigned project code before starting drawings or physical models.`,
      "1.2",
      "guest",
      adminId
    );
    insertPage.run(
      "handbook",
      "Employee Handbook",
      `## 1. Studio Culture & Working Hours\nStandard studio hours are Monday to Friday, 09:30 to 18:30 IST, with open pin-up critiques on alternate Fridays.\n\n## 2. Project File Hygiene\nAll working drawings follow the central Drawing Register. Never reuse an issued sheet number—reserve the next number in the portal before creating a layout.\n\n## 3. Reimbursements & Site Visits\nSubmit travel and food reimbursements within 14 days of returning from site. Attach clear receipt scans to every expense row and print the studio-branded sheet for accounts.\n\n## 4. Leave & Coordination\nCoordinate planned leave with your project lead at least 7 days in advance and log handover action items in your project's latest MOM.\n\n## 5. Archiving & IP\nAll CAD/BIM models, photographs, and monographs produced at the studio remain the property of Vastushilpa SANGATH LLP.`,
      "2.4",
      "employee",
      adminId
    );
    insertPage.run(
      "internship-format",
      "Internship Format & Paperwork",
      `## Required Internship Documents\n\n- **Joining Form:** Complete on Day 1 and hand to Studio Operations.\n- **Weekly Log Sheet:** Record studio hours, tasks, and site visits every Friday.\n- **Portfolio Formatting Rules:** A3 landscape PDF, minimum 150 dpi drawings, project credits listed explicitly.\n- **Completion Certificate Request:** Submit 2 weeks prior to your concluding date along with your exit handover checklist.`,
      "1.1",
      "guest",
      adminId
    );
    insertPage.run(
      "quantity-guide",
      "Quantity Surveying & BOQ Hub",
      `## Standard Measurement & BOQ References\n\nThis modular hub hosts approved Bill of Quantities (BOQ) templates, built-up area calculation sheets, and rate reference documents.\n\n### Planned Expansion Slot\nInteractive area-statement calculators, live BOQ trackers, and material rate sheets will plug into this module once studio leads finalize field requirements.`,
      "0.9",
      "guest",
      adminId
    );
    insertPage.run(
      "compliance-guide",
      "NBC & Municipal Compliance Hub",
      `## Statutory Reference Repository\n\nOrganized reference checklists for National Building Code (NBC 2016), Gujarat Development Control Regulations (GDCR), fire-safety egress widths, and universal accessibility norms sorted by building typology.\n\n### Planned Expansion Slot\nAutomated rule checks and interactive project audit checklists will plug into this module once finalized with the studio team.`,
      "0.9",
      "guest",
      adminId
    );
    insertPage.run(
      "ai-resources-guide",
      "Studio AI Resources & Workflows",
      `## Approved AI Workflows for Architecture\n\nUse this library for studio-tested rendering prompts, ComfyUI node presets, architectural specification summarization prompts, and image upscaling guidelines.\n\n### Usage Policy\n- Never upload confidential client CAD models or unreleased competition boards to public external AI tools.\n- Always verify code/NBC references manually before issuing.`,
      "1.0",
      "guest",
      adminId
    );

    // Seed Starter Real Local Files so every catalog downloads immediately
    const seedFile = (
      title: string,
      description: string,
      category: string,
      subcategory: string,
      projectTag: string,
      version: string,
      filename: string,
      content: string,
      visibility: "guest" | "employee",
      isCurrent = 1,
      supersedesId: number | null = null
    ): number => {
      const saved = storage.saveFile(Buffer.from(content, "utf8"), filename, "text/plain; charset=utf-8", category);
      const res = db
        .prepare(
          `INSERT INTO files (title, description, category, subcategory, project_tag, version, storage_type, storage_key, original_name, mime_type, size_bytes, visibility, is_current, supersedes_id, uploaded_by)
           VALUES (?, ?, ?, ?, ?, ?, 'local', ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          title,
          description,
          category,
          subcategory,
          projectTag,
          version,
          saved.storageKey,
          saved.originalName,
          saved.mimeType,
          saved.sizeBytes,
          visibility,
          isCurrent,
          supersedesId,
          adminId
        );
      return Number(res.lastInsertRowid);
    };

    const oldStdId = seedFile(
      "VSS Archicad 28 Studio Template",
      "Previous release retained for ongoing 2025 projects.",
      "standard",
      "Templates",
      "General",
      "3.1",
      "VSS_Archicad28_Template_v3.1.txt",
      "Vastushilpa SANGATH LLP - Archicad 28 Template Notes v3.1\nPlaceholder package file for LAN testing.\n",
      "guest",
      0,
      null
    );
    seedFile(
      "VSS Archicad 28 Studio Template",
      "Current office template with updated pen sets, layout masters, and BIM layer combos.",
      "standard",
      "Templates",
      "General",
      "3.2",
      "VSS_Archicad28_Template_v3.2.txt",
      "Vastushilpa SANGATH LLP - Archicad 28 Template Notes v3.2\n- Updated layer combinations\n- Revised A1/A3 master layouts\n",
      "guest",
      1,
      oldStdId
    );
    seedFile(
      "VSS Layer & File Naming Protocol",
      "Standard project code, discipline, and sheet naming convention.",
      "standard",
      "Naming Conventions",
      "General",
      "2.0",
      "VSS_Naming_Protocol_v2.txt",
      "Format: [PROJECT]-[DISCIPLINE]-[SHEET]-[REV]\nExample: ACP-A-101-R0\n",
      "guest"
    );
    seedFile(
      "Approved Pen Tables & Lineweight Sheet",
      "Plot style reference (0.09mm hairline to 0.70mm section cut).",
      "lineweight",
      "Pen Tables",
      "General",
      "1.4",
      "VSS_Lineweight_Guide_v1.4.txt",
      "Pen 1: 0.09mm Grid/Hatch\nPen 2: 0.18mm Elevation\nPen 3: 0.35mm Plan Wall\nPen 4: 0.50mm Primary Cut\n",
      "guest"
    );
    seedFile(
      "Ahmedabad Civic Pavilion — Site Survey",
      "Base topological survey and benchmark levels.",
      "reference",
      "Site Surveys",
      "Ahmedabad Civic Pavilion",
      "1.0",
      "ACP_Site_Survey_R0.txt",
      "Project: Ahmedabad Civic Pavilion\nDatum: 52.40m MSL\n",
      "employee"
    );
    seedFile(
      "Graphisoft Archicad 28 — Build 5000",
      "Standard office BIM build and required studio add-ons.",
      "software",
      "BIM",
      "General",
      "28.0.5000",
      "Archicad_28_Setup_Notes.txt",
      "Install Build 5000 and apply VSS License Server configuration.\n",
      "employee"
    );
    seedFile(
      "Studio Exposed Concrete & Kota Texture Pack",
      "Seamless 4K PBR maps approved for internal visualizations.",
      "graphics_models",
      "Material Packs",
      "General",
      "1.3",
      "VSS_Texture_Pack_Manifest.txt",
      "Includes: Board-formed concrete, polished Kota, lime plaster, terracotta china mosaic.\n",
      "employee"
    );
    seedFile(
      "Standard BOQ Excel Structure",
      "Baseline Bill of Quantities sheet format for architectural tenders.",
      "quantity",
      "BOQ Templates",
      "General",
      "1.0",
      "VSS_Standard_BOQ_Template.txt",
      "Sections: Earthwork, Concrete, Masonry, Finishes, MEP Provisional Sums.\n",
      "guest"
    );
    seedFile(
      "NBC 2016 Fire & Egress Checklist",
      "Quick-reference stairwell, corridor, and refuge area checklist.",
      "compliance",
      "Fire Safety",
      "General",
      "1.1",
      "NBC_2016_Egress_Checklist.txt",
      "1. Min exit width\n2. Travel distance by occupancy\n3. Stair pressurization\n",
      "guest"
    );
    seedFile(
      "Internship Weekly Log Template",
      "Downloadable blank log sheet for studio interns.",
      "template",
      "Internship",
      "General",
      "1.0",
      "VSS_Intern_Weekly_Log.txt",
      "Week #: __ | Dates: __\nTasks / Hours / Lead Sign-off\n",
      "guest"
    );
    seedFile(
      "Architectural Concept Render Prompts (Clay & Daylight)",
      "Studio-calibrated prompts for translating white massing screenshots into monsoon/daylight material studies.",
      "ai_resource",
      "Rendering Prompts",
      "General",
      "1.2",
      "VSS_AI_Render_Prompts_v1.2.txt",
      "Prompt 1 (Exposed Concrete + Kota): Architectural photography, overcast Ahmedabad daylight, board-formed concrete...\n",
      "guest"
    );

    // Seed Sample Tenders
    const insertTender = db.prepare(
      `INSERT INTO tenders (tender_ref, project_name, title, due_date, estimated_value, vendor_name, status, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertTender.run("VS-TND-2026-001", "Ahmedabad Civic Pavilion", "Civil & Exposed Concrete Package", "2026-12-30", 48500000, "Shreeji Infra Pvt. Ltd.", "Evaluation", "3 bids received; technical comparison sheet under review.", adminId);
    insertTender.run("VS-TND-2026-002", "Sabarmati Riverfront Cultural Annex", "Facade Louvers & Acoustic Glazing", "2027-01-12", 19200000, "", "Floating", "BOQ and A-301 wall section issued to 4 shortlisted vendors.", adminId);

    // Seed Sample Drawings
    const insertDrawing = db.prepare(
      `INSERT INTO drawings (project_name, code, title, discipline, revision, status, last_issued_at, reserved_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertDrawing.run("Ahmedabad Civic Pavilion", "A-001", "Site Plan & Context", "Architectural", "R1", "For Approval", today, empId);
    insertDrawing.run("Ahmedabad Civic Pavilion", "A-101", "Ground Floor Plan", "Architectural", "R0", "WIP", null, empId);
    insertDrawing.run("Ahmedabad Civic Pavilion", "S-101", "Foundation Framing Plan", "Structural", "R0", "For Information", today, adminId);

    // Seed Sample Form Submission & Transmittal
    db.prepare(
      `INSERT INTO form_submissions (ref_no, form_type, title, project_name, author_id, status, payload_json, total_amount)
       VALUES (?, 'travel', ?, ?, ?, 'submitted', ?, ?)`
    ).run(
      "VS-TRV-2026-001",
      "Site Visit — Gandhinagar Municipal Review",
      "Ahmedabad Civic Pavilion",
      empId,
      JSON.stringify({
        employee_name: empName,
        rows: [
          { date: today, mode: "Cab", from: "Sangath Studio", to: "Gandhinagar", project_code: "ACP", description: "Municipal presentation round-trip", amount: 1450 },
          { date: today, mode: "Parking", from: "Gandhinagar", to: "Gandhinagar", project_code: "ACP", description: "Civic center parking", amount: 120 },
        ],
      }),
      1570
    );

    db.prepare(
      `INSERT INTO transmittals (transmittal_id, project_name, recipient_name, recipient_firm, issue_date, purpose, direction, drawings_json, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, 'outgoing', ?, ?, ?)`
    ).run(
      "VS-TR-2026-001",
      "Ahmedabad Civic Pavilion",
      "Rohan Desai",
      "Desai Structural Consultants",
      today,
      "For Approval",
      JSON.stringify([{ code: "A-001", title: "Site Plan & Context", revision: "R1", copies: 2 }]),
      "Submitted for structural grid alignment.",
      empId
    );

    logActivity({ id: adminId, email: adminEmail }, "seed", "system", "init", "Initialized Sangath Studio Portal database");
  }
}
