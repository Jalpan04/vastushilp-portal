# FORMAT STANDARDS — VASTUSHILPA SANGATH LLP (VSS)

Official studio standard for all **Vastushilpa Sangath LLP** documents — Word (`.docx`), Direct PDF / Print, and Blank Studio Templates. Every studio form, report, CV, and Minutes of Meeting must match these exact measurements so that Direct PDF exports and Word `.docx` exports achieve **1:1 visual parity**.

---

## 1. Page Setup & Margins

| Property | Millimeters | Points | Word OOXML (Twips / DXA) | CSS (`print.css`) |
| --- | --- | --- | --- | --- |
| **Paper Size** | `210 × 297 mm` (A4 Portrait) | `595.3 × 841.9 pt` | `w:w="11906" w:h="16838"` | `size: A4 portrait;` |
| **Top Margin** | `30 mm` (`3 cm`) | `85.0 pt` | `w:top="1701"` | `.vss-print-header-space { height: 26mm; }` (inside `4mm` `@page`) |
| **Bottom Margin** | `20 mm` (`2 cm`) | `56.7 pt` | `w:bottom="1134"` | `.vss-print-footer-space { height: 16mm; }` (inside `4mm` `@page`) |
| **Left & Right Margins** | `15 mm` each | `42.5 pt` | `w:left="850" w:right="850"` | `padding: 0 11mm;` (inside `4mm` `@page`) |
| **Header from Top** | `10 mm` (`1 cm`) | `28.3 pt` | `w:header="567"` | `.vss-print-frame-inner { padding-top: 4mm; }` (`4+2+4=10mm`) |
| **Footer from Bottom** | `12 mm` | `34.0 pt` | `w:footer="680"` | `.vss-print-frame-inner { padding-bottom: 6mm; }` (`4+2+6=12mm`) |
| **Content Width** | `180 mm` (`18 cm`) | `510.2 pt` | `10205 dxa` | `100%` inside `11mm` padding |

---

## 2. Official Color Palette

| Role | Hex | RGB | Word OOXML | Usage |
| --- | --- | --- | --- | --- |
| **VSS Brand Red (Mandatory)** | `#a8424d` | `rgb(168, 66, 77)` | `A8424D` | Double page border, table borders, Sun logo, brand accent (`--accent`) |
| **Primary Ink** | `#231f20` | `rgb(35, 31, 32)` | `231F20` | All body text, headings, table values, footer |
| **Secondary / Label Ink** | `#444444` | `rgb(68, 68, 68)` | `444444` | Borderless Personal Details labels (CV) |
| **Paper Surface** | `#ffffff` | `rgb(255, 255, 255)` | `FFFFFF` | Page background, table cells (never tinted) |

**Banned Colors:** Never use `#ab4552`, `#b64756`, pure `#ff0000`, or browser-default blue anywhere in documents or templates.

---

## 3. Double Red Page Border

Every page of every VSS document — including multi-page continuations and short final pages — is framed by a closed double `#a8424d` border on all 4 sides.

| Layer | Distance from Page Edge | Stroke Width | Style & Color | Word OOXML (`header1.xml`) | CSS (`print.css`) |
| --- | --- | --- | --- | --- | --- |
| **Outer Line** | `4 mm` from all 4 edges | `1 pt` | Solid `#a8424d` | `posOffset="144000"`, `202×289 mm` (`7272000×10404000` EMU), `ln w="12700"` | `@page { margin: 4mm; }` + `.vss-print-frame { border: 1pt solid #a8424d; padding: 2mm; }` |
| **White Gap** | `2 mm` between lines | — | Clean white gap | `6mm - 4mm = 2mm` | `padding: 2mm;` |
| **Inner Line** | `6 mm` from all 4 edges | `1 pt` | Solid `#a8424d` | `posOffset="216000"`, `198×285 mm` (`7128000×10260000` EMU), `ln w="12700"` | `.vss-print-frame-inner { border: 1pt solid #a8424d; }` |

- **Why Word uses header rectangles instead of `w:pgBorders`:** Word's built-in `w:pgBorders w:val="double"` enforces a narrow hardcoded line gap. Two anchored vector rectangles inside `word/header1.xml` guarantee the exact `2 mm` gap on every page.
- **Why PDF print uses `position: fixed`:** Inside `@media print`, `.vss-print-frame` is `position: fixed; inset: 0;` (with `transform`/`will-change`/`animation` cleared on `.app-shell` and `.page-transition`), repeating the closed 4-sided double border on every A4 page automatically.

---

## 4. Header (Sun Logo) & Footer

### Header — Centered VSS Sun Mark
- **Asset:** `public/brand/sangath-sun-red.png`
- **Exact Size:** **`14 × 14 mm`** = **`504000 × 504000 EMU`** (never stretch or resize).
- **Horizontal Alignment:** Centered on the A4 page.
- **Vertical Placement:** Starts **`10 mm`** (`567 twips`) from the top page edge (`4 mm` below the inner top red border).
- **Repeats:** On **every page** (`word/header1.xml` in Word; inside `.vss-print-frame-inner` in PDF).

### Footer — Studio Wordmark
- **Exact Text:** `VASTUSHILPA SANGATH LLP` (ALL CAPS, no punctuation).
- **Font:** `SF Pro Display`, **`10 pt`** (`w:sz="20"`), Regular (`400`, upright), `#231f20`, letter-spacing `0.02em`.
- **Horizontal Alignment:** Centered on the A4 page.
- **Vertical Placement:** **`12 mm`** (`680 twips`) from the bottom page edge (`6 mm` above the inner bottom red border).
- **Repeats:** Pinned to the bottom of **every page**, even on a short final page.

---

## 5. Typography & Weight Hierarchy

| Property | Standard Value | Word OOXML | CSS (`base.css` / `print.css`) |
| --- | --- | --- | --- |
| **Font Family** | **SF Pro Display (Upright)** | `w:ascii="SF Pro Display" w:hAnsi="SF Pro Display" w:cs="SF Pro Display" w:eastAsia="SF Pro Display"` | `"VSS SF Pro"` (self-hosted from `public/fonts/sf-pro/*.OTF`) |
| **Font Size (Everything)** | **`10 pt`** | `w:sz="20" w:szCs="20"` | `font-size: 10pt !important;` |
| **Upright Weights** | `400` Regular, `500/600` Medium, `700` Bold | `w:b w:val="0"` (regular) / `w:b w:val="1"` (bold) | `SFPRODISPLAYREGULAR.OTF` (`400`), `SFPRODISPLAYMEDIUM.OTF` (`500`/`600`), `SFPRODISPLAYBOLD.OTF` (`700`) |
| **Italic Rule** | **Upright text only** | `w:i` omitted for normal paragraphs and tables | `font-style: normal !important;` |
| **Line Spacing** | **`1.15`** | `w:line="276" w:lineRule="auto"` | `line-height: 1.15;` |

### Hierarchy (Via Weight, Case & VSS Red — Never Oversized Fonts)
- **Document Title** (e.g., `MINUTES OF MEETING`, `CURRICULUM VITAE`): `10 pt`, Bold (`700`), ALL CAPS, `#231f20`, centered near the top below the Sun logo.
- **Subtitle / Firm Line** (e.g., `Project : ...`, `VSS | Vastushilpa Sangath LLP`): `10 pt`, Regular (`400`), `#231f20`, centered.
- **Section Headings** (e.g., `PERSONAL DETAILS`, `EDUCATION`, `ATTENDEES`): `10 pt`, Bold (`700`), ALL CAPS, left-aligned in **VSS Red (`#a8424d`)**, **`keepNext` / `break-after: avoid`**.
- **Body Text & Bullets:** `10 pt`, Regular (`400`), `#231f20`, left-aligned, `1.15` line spacing with clean gaps between bullets.

---

## 6. Table Standards

### Default VSS Red-Bordered Table (`.vss-red-table`)
- **Total Width:** Full content width **`180 mm`** (`18 cm` / `10205 dxa` / `100%`), centered, `tblLayout="fixed"`.
- **Border Stroke:** **`0.75 pt`** (`3/4 pt`, `w:sz="6"`), solid **`#a8424d`**, collapsed (`border-collapse: collapse`).
- **Cell Backgrounds:** Pure white (`#ffffff`, no shading).
- **Cell Padding:** **`1 mm`** top & bottom (`57 dxa`), **`2 mm`** left & right (`113 dxa`) (`padding: 1mm 2mm;`).
- **Header Row (`<th>`):** `10 pt`, Bold (`700`), ALL CAPS, `#231f20`, repeat as header row (`<w:tblHeader/>` / `<thead>`).
- **Long Tables:** Never allow a row to split mid-line across pages (`<w:cantSplit/>` / `tr { break-inside: avoid; }`).
- **Borderless Info Blocks:** Remove borders and use Muted Label (`#444444`) for labels.

### Exact Column Splits by Document Type

| Document | Table | Column Widths (DXA / %) | Borders |
| --- | --- | --- | --- |
| **Minutes of Meeting (MOM)** | Venue / Date & Time | `2551 / 7654 dxa` (`25% / 75%`) | `#a8424d` `0.75pt` |
| **Minutes of Meeting (MOM)** | Attendees (2-col) | `5102 / 5103 dxa` (`50% / 50%`) | `#a8424d` `0.75pt` |
| **Curriculum Vitae (CV)** | Personal Details | `3405 / 6800 dxa` (`34% / 66%`) | **Borderless (`none`)**, `#444444` labels |
| **Curriculum Vitae (CV)** | Education / Employment | `2205 / 8000 dxa` (`22% / 78%`) | `#a8424d` `0.75pt` |
| **Curriculum Vitae (CV)** | Project Experience (3-col) | `1405 / 2700 / 6100 dxa` (`14% / 27% / 59%`) — `YEAR`, `PROJECT CATEGORY`, `PROJECT` | `#a8424d` `0.75pt` |
| **Curriculum Vitae (CV)** | Memberships / Bio | `10205 dxa` (`100%`) | `#a8424d` `0.75pt` |
| **Travel Reimbursement** | Claim Grid (7-col) | `17 / 14 / 13 / 15 / 11 / 15 / 15 %` | `#a8424d` `0.75pt` |
| **Food Reimbursement** | Claim Grid (6-col) | `13 / 22 / 17 / 18 / 16 / 14 %` | `#a8424d` `0.75pt` |
| **Leave Application** | Field Rows | `205px` label + `14px` `:` + `1fr` `0.75pt` `#231f20` underline | Bottom rule only |

---

## 7. Multi-Page Pagination & Overflow Rules

1. **No Orphaned Headings:**
   - **Word:** Every section heading paragraph MUST include `<w:keepNext/>`.
   - **PDF Print:** Wrap each heading + its table/box in `<div className="vss-keep-together">` (`break-inside: avoid`) and apply `.vss-section-heading` (`break-after: avoid`).
2. **Safe Header & Footer Zones on Every Page:**
   - **PDF Print:** Always wrap printable content in `<VssPrintSheet>` (`.vss-print-table` with `thead` `26.5mm` spacer and `tfoot` `18mm` spacer) so overflowing content never overlaps the Sun logo or `VASTUSHILPA SANGATH LLP` footer.
3. **Long Bullet Lists (MOM):**
   - Render each bullet/paragraph as its own `<tr><td>` inside `.vss-print-table > tbody` so Chromium breaks cleanly between individual bullets at the bottom of Page 1 instead of pushing the entire list to Page 2.
4. **Browser Print Dialog Setting:**
   - Uncheck **Headers and footers** in Chrome/Edge print settings so browser timestamps and `localhost` URLs never appear outside the red border.

---

## 8. Content Hygiene & File Naming

- **No Parenthetical Helper Text in Final Exports:** Never print or export form hints such as `(not applicable for VSS internal)` or `(Post 12th standard degrees)` in the final document.
- **Omit Empty Fields & Sections:** If a field, row, or entire section has no data, omit it completely from the exported Word `.docx` and PDF so there are no blank boxes or empty lines.
- **Chronological Ordering:** Always sort **Education**, **Employment History**, and **Project Experience** from **latest to oldest** (`present`/`current` first, then descending year).
- **Date Formats:**
  - Leave & Reimbursement tables: `YY/MM/DD`
  - CV Date of Birth: `YYYY/MM/DD`
  - MOM & General Dates: `DD MMM YYYY` (e.g., `22 Dec 2026`, IST local time — never UTC).
- **Export Filenames:**
  - MOM: `YYYY-MM-DD_MOM_PROJECT_NAME.docx`
  - CV: `VSS_CV_Full_Name.docx`

---

## 9. Checklist for Creating Any New VSS Document

1. Start from an approved template (`public/templates/mom-template.docx` or `public/templates/cv-template.docx`) or `<VssPrintSheet>` in React.
2. Verify **Sun logo** is `54 × 54 px` (`514350 × 514350 EMU`) and centered `9.5 mm` from top.
3. Verify **double red border** is `#a8424d`, `0.8 pt` stroke, `4.5 pt` gap, `4.34 mm` from page edge on all 4 sides.
4. Verify **font** is upright **SF Pro Display** (`"VSS SF Pro"` in CSS), **`10 pt`** (`w:sz="20"`) everywhere.
5. Verify **footer** reads `VASTUSHILPA SANGATH LLP` centered at `12.0 mm` from bottom on every page.
6. Verify **section headings** use `<w:keepNext/>` (Word) and `.vss-keep-together` (PDF).
7. Verify **empty fields/sections** and **parenthetical hints** are stripped from the final output.
