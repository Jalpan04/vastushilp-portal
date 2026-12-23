# Vastushilp Portal — Restructure Plan (Draft)

> **Status:** Planning only — no code, route, or database changes have been applied yet.  
> Top-level navigation restructures to: **`Home` · `Work` · `Library`** (+ `Console` for Admin).

---

## Top-Level Structure

- **Home** (`/`) — Studio dispatch, calendar, today's meetings
- **Work** (`/forms`) — Actionable forms, onboarding, and meetings
- **Library** (`/documents/...`) — All 6 reference sections below (`Architecture`, `Engineering`, `Graphics & Communication`, `Software & AI`, `Tenders`, `Misc`)

---

## 0. Work Tab

**Cards / items inside Work (6 items):**

| Item | Status | Current Route / Notes |
| --- | --- | --- |
| Travel & reimbursement | **HAVE** | `/forms/travel` (+ landscape PDF & blank `.docx` templates) |
| Leave request | **HAVE** | `/forms/leave` (+ blank `.docx` template) |
| Employee handover | **HAVE** | `/forms/handover` (+ blank `.docx` & `.xlsx` template) |
| CV | **HAVE** | `/forms/cv` (+ blank `.docx` template) |
| Onboarding (read me) | **HAVE** | `/onboarding` (move/surface inside **Work**) |
| Meetings | **HAVE** | `/rooms` (move/surface inside **Work**) |

---

## 1. Library → Architecture

**Top-level cards inside `/documents/architecture` (2 cards):**

1. **Archicad Standards**
2. **Documentation Standards**

### Card 1: Archicad Standards

| Item Requested | Status | Current File in Portal / Notes |
| --- | --- | --- |
| 3D modelling tips + hacks | **HAVE** | `3D Modelling _Tips and Hacks_.xlsx` (currently in `standard / BIM Workflow`, id `5`) |
| 3D work environment | **MISSING** | Needs placeholder slot (no `.xml` / `.we` / `.pdf` work environment file in DB) |
| Shortcut PDF + scheme | **MISSING** | Needs placeholder slot (no shortcut PDF or keyboard scheme file in DB) |

### Card 2: Documentation Standards

| Item Requested | Status | Current File in Portal / Notes |
| --- | --- | --- |
| Template file | **MISSING** | Needs placeholder slot (no studio Archicad `.tpl` template file in DB; only sample `.pln`/`.pla` exercises exist) |
| Drawing list | **HAVE** | `VSS_Drawing_List.numbers` (currently in `standard / Drawings & BIM Checklists` id `70` & `reference / Trackers` id `11`) |
| Transmittal list | **HAVE** | `VSS_TRANSMITAL LIST FORMAT.numbers` (currently in `standard / Drawings & BIM Checklists` id `91` & `reference / Trackers` id `12`) |
| GFC drawing checklist | **HAVE** | `GFC_Checklist.xlsx` (currently in `standard / Drawings & BIM Checklists` id `67` & `reference / Checklists` id `9`) |
| Site visit report | **HAVE** | `Project_Site_Visit_Report_VSS.key` (id `48`), `.ppt` (id `49`), `06-mar-2020.pdf` (id `50`), `06-mar-2020.key` (id `82`) (currently in `template / Site Report`) |
| Snaglist report | **HAVE** | `Project_Snaglist_Report_VSS.key` (id `51`), `.ppt` (id `52`), `Snaglist report aug 2022.pdf` (id `53`), `Snag list for Museum building Block A & B.ppt` (id `61`), `Snaglist Compliance.key` (id `81`) (currently in `template / Snag List`) |
| MOM | **HAVE** | `mom-template.docx` (in `public/templates/` & `data/files/template/`) + `Templates/VSS_Minutes_of_Meeting.docx` (and live editor at `/forms/mom`) |

### Unassigned Existing Architecture Files (Decide Where to Move or Archive)
- `Existing favorites.prf` (Archicad Favorites Preset)
- `INT_AC Training Series Vol.1–4.pdf` + `Training Vol 1–4` `.pln`/`.pla`/`.mod`/`.ifc`/`.dwg`/texture assets
- `01–04 Pavilion.pln`
- `100 SCALE ELEV + SECTIONS.pdf`, `A.11.1 100 SCALE PLAN.pdf`, `20 SCALE TOILET PLAN.pdf`, `20 SCALE WALL SECTIONS.pdf` (Lineweights)
- `PocketDoorSection1.pdf`, `Furniture Layout_1/2.dwg`, `W-01 Site.dwg`, `VSS Drawing Reference file Tracker.docx`
- `A_bad Architectural Map SangathProj.pdf`

---

## 2. Library → Graphics & Communication

**Top-level cards inside `/documents/graphics` (1 card):**

1. **Graphics Standards**

### Card 1: Graphics Standards

| Item Requested | Status | Current File in Portal / Notes |
| --- | --- | --- |
| Project report template | **HAVE** | `DYP Report_20260303.idml` (id `55`), `DYP Report_20260303.pdf`, `DYP_Report_20260303_InDesign_Package.zip` (currently in `template / Project Report`) |
| Keynote template | **HAVE** | `Project_Site_Visit_Report_VSS.key` (id `48`), `Project_Snaglist_Report_VSS.key` (id `51`), `06-mar-2020.key` (id `82`), `Snaglist Compliance.key` (id `81`) — _confirm if a separate general Keynote deck template is also needed_ |
| Instagram templates | **HAVE** | `Hiring instagram post template.psd` (id `31`, currently in `graphics_social / Hiring`) |
| Automated email response template | **MISSING** | Needs placeholder slot (only `VSS_Email signature.docx` and `VSS LLP Resources for email.docx` exist in DB) |
| Company profile template | **MISSING** | Needs placeholder slot (no company profile template in DB) |

### Unassigned Existing Graphics Files (Decide Where to Move or Archive)
- `Sun logo_Red.png` (Brand Marks / Studio Maps & Brand)
- `SIGNATURE IMAGE.png` & `VSS_Email signature.docx` (Email Signature)
- `VSS_ hiring calls for applications.docx` (Hiring)
- `Wood-floorboards-texture.jpg`, `wood_texture_2.jpg`, `Concrete 01-opt GS.jpg`, `metal-8_inverse.jpg`, `Archimats Pattern 06 GS.jpg` (Textures)
- `A_bad Architectural Map SangathProj.pdf`

---

## 3. Library → Software & AI

**Cards link directly to software download pages under `https://github.com/VASTUSHILPA-SANGATH-LLP` (4 cards):**

| Card | Target / Status | Notes |
| --- | --- | --- |
| File folder setup | **LINK NEEDED (GitHub)** | Redirects to download page under `https://github.com/VASTUSHILPA-SANGATH-LLP` (exact repo URL needed, else link to org page) |
| NBC chatbot | **LINK NEEDED (GitHub)** | Redirects to download page under `https://github.com/VASTUSHILPA-SANGATH-LLP` (exact repo URL needed, else link to org page) |
| Archicad inspection plugin | **LINK NEEDED (GitHub)** | Redirects to download page under `https://github.com/VASTUSHILPA-SANGATH-LLP` (exact repo URL needed, else link to org page) |
| Prompt bank | **HAVE + Optional GitHub Link** | `AI prompt bank and others.docx` (id `38`, currently in `ai_resource / Prompts`) — confirm if it should also redirect to a GitHub repo or open/download the `.docx` |

---

## 4. Library → Tenders

**Top-level cards inside `/documents/tenders` (1 card):**

1. **Documents to Apply**

### Card 1: Documents to Apply

| Item Requested | Status | Current File in Portal / Notes |
| --- | --- | --- |
| Experience certificate | **MISSING** | Needs placeholder slot (no experience certificates in DB) |
| Key personnel CVs | **MISSING** | Needs placeholder slot (only blank `cv-template.docx` exists; completed staff CVs not uploaded yet) |
| Green rating certificates | **MISSING** | Needs placeholder slot (no green rating certificates in DB) |
| Project list with client details | **MISSING / CONFIRM** | Needs placeholder slot (`1. Project Directory.xlsx` exists in `tender / Directories` — confirm if that covers it or if a separate completed project list is needed) |

### Unassigned Existing Tender Files (Decide Where to Move or Archive)
- `1. Project Directory.xlsx`, `2. Vendors Directory.xlsx` (Directories)
- `3. Tender Schedule (1).xlsx`, `Tender Schedule.xlsx` (Schedules)
- `4. Drawing Check List.xlsx`, `5. Documents list.xlsx` (Checklists)
- `6. OEM comparison and RA Format.xlsx`, `6. RDS MEPF VSS Room Data Sheet RAS.xlsx`, `7. PHE Room Data Sheet.xlsx`, `8. RDS AccessControl.xlsx`, `9. RDS CCTV Camera Matrix R0.XLS`, `10. Electrical BOQ for External Development.xlsx`, `11. Site Status report format.xlsx`

---

## 5. Library → Engineering

**Top-level cards inside `/documents/engineering` (5 cards):**

| Card | Status | Current File in Portal / Notes |
| --- | --- | --- |
| MOM | **HAVE** | `mom-template.docx` (in `public/templates/` & `data/files/template/`) + `Templates/VSS_Minutes_of_Meeting.docx` (and live editor at `/forms/mom`) |
| BOQ | **HAVE** | `10. Electrical BOQ for External Development.xlsx` (id `22` / `83`), `6. OEM comparison and RA Format.xlsx` (id `23` / `106`) |
| Terms of Contract | **MISSING** | Needs placeholder slot (no Terms of Contract file in DB) |
| Vendor list | **HAVE** | `2. Vendors Directory.xlsx` (id `40`, currently in `tender / Directories`) |
| Data sheets | **HAVE** | `6. RDS MEPF VSS Room Data Sheet RAS.xlsx` (id `25` / `84`), `7. PHE Room Data Sheet .xlsx` (id `24` / `62`), `8. RDS AccessControl.xlsx` (id `26` / `85`), `9. RDS CCTV Camera Matrix R0.XLS` (id `27` / `63`) |

---

## 6. Library → Misc

**Top-level cards inside `/documents/misc` (1 card):**

| Card | Status | Current File in Portal / Notes |
| --- | --- | --- |
| Email Signature | **HAVE** | `VSS_Email signature.docx` (id `30` / `80`), `SIGNATURE IMAGE.png` (id `29` / `60`), plus live signature generator at `/signature` |

### Unassigned Existing Misc Files (Decide Where to Move or Archive)
- `VSS Circular template - 2026.docx` (id `45` / `66`)
- `VSS LLP Resources for email.docx` (id `47` / `87`)
- `VSS LLP Resources  for physical copy.docx` (id `46` / `86`)

---

## 7. Implementation Checklist (Ready When Approved)

- Rename top-level nav **Documents** -> **Library** (`Home · Work · Library`, plus `Console` for Admin).
- Move **Onboarding (read me)** and **Meetings** into **Work** alongside `Travel & reimbursement`, `Leave request`, `Employee handover`, and `CV`.
- Reorganize **Library** into the exact 6 sections & cards above, keeping all existing files intact where mapped and adding clean placeholder cards/slots for missing items.

---

## 8. Master Missing Items List (Placeholders Needed)

### Architecture → Archicad Standards
- [ ] **3D work environment** — no file in database yet
- [ ] **Shortcut PDF + scheme** — no file in database yet

### Architecture → Documentation Standards
- [ ] **Template file** — no Archicad `.tpl` studio template file in database yet

### Graphics & Communication → Graphics Standards
- [ ] **Automated email response template** — no file in database yet
- [ ] **Company profile template** — no file in database yet
- [ ] _Confirm:_ general Keynote presentation template (if distinct from Site Visit / Snag List `.key` files)

### Software & AI
- [ ] **Exact GitHub repo URL** for **File folder setup** (fallback: `https://github.com/VASTUSHILPA-SANGATH-LLP`)
- [ ] **Exact GitHub repo URL** for **NBC chatbot** (fallback: `https://github.com/VASTUSHILPA-SANGATH-LLP`)
- [ ] **Exact GitHub repo URL** for **Archicad inspection plugin** (fallback: `https://github.com/VASTUSHILPA-SANGATH-LLP`)
- [ ] _Confirm:_ **Prompt bank** — link to GitHub repo, or keep `AI prompt bank and others.docx` directly?

### Tenders → Documents to Apply
- [ ] **Experience certificate** — no file in database yet
- [ ] **Key personnel CVs** — no completed CVs in database yet (only blank `cv-template.docx` exists)
- [ ] **Green rating certificates** — no file in database yet
- [ ] **Project list with client details** — no file in database yet (confirm if `1. Project Directory.xlsx` should be reused)

### Engineering
- [ ] **Terms of Contract** — no file in database yet
