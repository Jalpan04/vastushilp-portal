# FORMAT STANDARDS — VASTUSHILPA SANGATH LLP (VSS)

Official studio standard for all **Vastushilpa Sangath LLP** documents — Word (`.docx`), Direct PDF / Print, and Blank Studio Templates. Every studio form, report, CV, and Minutes of Meeting must match these exact measurements so that Direct PDF exports and Word `.docx` exports achieve **1:1 visual parity**.

---

## 1. Page Setup & Margins

| Property | Millimeters | Points | Word OOXML (Twips / DXA) | CSS (`print.css`) |
| --- | --- | --- | --- | --- |
| **Paper Size** | `210 × 297 mm` (A4 Portrait) | `595 × 842 pt` | `w:w="11900" w:h="16840"` | `size: A4 portrait;` |
| **Page Edge -> Outer Red Border** | `4.34 mm` (all 4 sides) | `12.3 pt` | `posOffset="156210"` EMU | `@page { margin: 4.34mm; }` |
| **Content Left / Right Margin** | `15.87 mm` from page edge | `45.0 pt` | `w:left="900" w:right="900"` | `padding: 0 11.53mm;` (inside border) |
| **Content Top Margin** | `30.87 mm` from page top | `87.5 pt` | `w:top="1750"` | `.vss-print-header-space { height: 26.5mm; }` |
| **Content Bottom Margin** | `21.17 mm` from page bottom | `60.0 pt` | `w:bottom="1200"` | `.vss-print-footer-space { height: 18mm; }` |
| **Printable Content Width** | `178.26 mm` | `505.0 pt` | `10100 dxa` | `100%` inside `11.53mm` padding |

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
| **Outer Border** | `4.34 mm` (`12.3 pt`) | `0.8 pt` | Solid `#a8424d` | `570.7pt × 817.3pt` rect (`ln w="10605"`) | `.vss-print-frame { border: 0.8pt solid #a8424d; padding: 4.5pt; }` |
| **Gap Between Lines** | `1.59 mm` (`4.5 pt`) | — | White space | `16.8pt - 12.3pt = 4.5pt` | `padding: 4.5pt;` |
| **Inner Border** | `5.93 mm` (`16.8 pt`) | `0.8 pt` | Solid `#a8424d` | `561.8pt × 808.4pt` rect (`ln w="10605"`) | `.vss-print-frame-inner { border: 0.8pt solid #a8424d; }` |

- **Why Word uses header rectangles instead of `w:pgBorders`:** Word's built-in `w:pgBorders w:val="double"` enforces a narrow hardcoded line gap. Two anchored vector rectangles inside `word/header1.xml` guarantee the exact `4.5pt` gap on every page.
- **Why PDF print uses `position: fixed`:** Inside `@media print`, `.vss-print-frame` is `position: fixed; inset: 0;` (with `transform`/`will-change`/`animation` cleared on `.app-shell` and `.page-transition`), repeating the closed 4-sided double border on every A4 page automatically.

---

## 4. Header (Sun Logo) & Footer

### Header — Centered VSS Sun Mark
- **Asset:** `public/brand/sangath-sun-red.png`
- **Exact Size:** **`54 × 54 px`** = **`14.3 × 14.3 mm`** = **`514350 × 514350 EMU`** (exact parity across Word, PDF, and blank templates).
- **Horizontal Alignment:** Centered on the A4 page.
- **Vertical Placement:** Starts **`9.5 mm`** (`540 twips`) from the top page edge (`3.6 mm` below the inner top red border).
- **Repeats:** On **every page** (`word/header1.xml` in Word; inside `.vss-print-frame-inner` in PDF).

### Footer — Studio Wordmark
- **Exact Text:** `VASTUSHILPA SANGATH LLP` (ALL CAPS, no punctuation).
- **Font:** `SF Pro Display`, **`10 pt`** (`w:sz="20"`), Regular (`400`, upright), `#231f20`, letter-spacing `0.02em`.
- **Horizontal Alignment:** Centered on the A4 page.
- **Vertical Placement:** **`12.0 mm`** (`680 twips`) from the bottom page edge (`6.0 mm` above the inner bottom red border).
- **Repeats:** Pinned to the bottom of **every page**, even on a short final page.

---

## 5. Typography & Weight Hierarchy

| Property | Standard Value | Word OOXML | CSS (`base.css` / `print.css`) |
| --- | --- | --- | --- |
| **Font Family** | **SF Pro Display** | `w:ascii="SF Pro Display" w:hAnsi="SF Pro Display" w:cs="SF Pro Display" w:eastAsia="SF Pro Display"` | `"VSS SF Pro"` (self-hosted from `public/fonts/sf-pro/*.OTF`) |
| **Font Size (Everything)** | **`10 pt`** | `w:sz="20" w:szCs="20"` | `font-size: 10pt !important;` |
| **Upright Weights** | `400` Regular, `500/600` Medium, `700` Bold | `w:b w:val="0"` (regular) / `w:b w:val="1"` (bold) | `SFPRODISPLAYREGULAR.OTF` (`400`), `SFPRODISPLAYMEDIUM.OTF` (`500`/`600`), `SFPRODISPLAYBOLD.OTF` (`700`) |
| **Italic Rule** | **Never italic on normal text** | `w:i` omitted unless explicitly italicized by author | Explicit `font-style: normal` mapped only to upright `.OTF` files |
| **Line Height** | `1.15×` (Word) / `1.4` (bullets) | `w:line="276" w:lineRule="auto"` | `line-height: 1.4;` |

### Hierarchy (Via Weight & Case, Not Oversized Fonts)
- **Document Title** (e.g., `MINUTES OF MEETING`, `CURRICULUM VITAE`): `10 pt`, Bold (`600`/`700`), ALL CAPS, centered, `after: 60–160 twips`.
- **Subtitle / Firm Line** (e.g., `Project : ...`, `VSS | Vastushilpa Sangath LLP`): `10 pt`, Regular (`400`), centered, `after: 200–400 twips`.
- **Section Headings** (e.g., `PERSONAL DETAILS`, `EDUCATION`, `ATTENDEES`): `10 pt`, Bold (`600`/`700`), ALL CAPS, left-aligned, `before: 220–360 twips`, `after: 80–160 twips`, **`keepNext` / `break-after: avoid`**.
- **Body Text & Bullets:** `10 pt`, Regular (`400`), `#231f20`, left-aligned. Bullet indent: `left: 360 dxa`, `hanging: 360 dxa`, `after: 200 twips` (`8pt` in PDF).

---

## 6. Table Standards

### Default VSS Red-Bordered Table (`.vss-red-table`)
- **Total Width:** `100%` of content area (`10100 dxa` / `178.26 mm`), `tblLayout="fixed"`.
- **Border Stroke:** `0.75 pt` (`w:sz="6"`), solid **`#a8424d`**, collapsed (`border-collapse: collapse`).
- **Cell Padding:** `70–80 dxa` top/bottom, `80–100 dxa` left/right (`5px 6px` in CSS).
- **Minimum Row Height:** `250–255 dxa` (`24px` in CSS).
- **Table Header Cells (`<th>`):** `10 pt`, Bold (`600`), ALL CAPS (except `VSS LLP` / External Firm in MOM where regular weight is used), `#231f20`, white background (no shading fill).
- **Vertical Alignment:** `middle` for single-line rows; `top` for multi-line lists and bio boxes.
- **Row Protection:** `break-inside: avoid` on every `<tr>` so no table row splits mid-line across a page break.

### Exact Column Splits by Document Type

| Document | Table | Column Widths (DXA / %) | Borders |
| --- | --- | --- | --- |
| **Minutes of Meeting (MOM)** | Venue / Date & Time | `2600 / 7500 dxa` (`25.7% / 74.3%`) | `#a8424d` `0.75pt` |
| **Minutes of Meeting (MOM)** | Attendees (2-col) | `5040 / 5060 dxa` (`50% / 50%`), body min-height `2151 dxa` | `#a8424d` `0.75pt` |
| **Curriculum Vitae (CV)** | Personal Details | `3400 / 6700 dxa` (`34% / 66%`) | **Borderless (`none`)** |
| **Curriculum Vitae (CV)** | Education / Employment | `2200 / 7900 dxa` (`22% / 78%`) | `#a8424d` `0.75pt` |
| **Curriculum Vitae (CV)** | Project Experience (3-col) | `1400 / 2700 / 6000 dxa` (`14% / 27% / 59%`) — `YEAR`, `PROJECT CATEGORY`, `PROJECT` | `#a8424d` `0.75pt` |
| **Curriculum Vitae (CV)** | Memberships / Bio | `10100 dxa` (`100%`) | `#a8424d` `0.75pt` |
| **Travel Reimbursement** | Claim Grid (7-col) | `17 / 14 / 13 / 15 / 11 / 15 / 15 %` | `#a8424d` `0.75pt` |
| **Food Reimbursement** | Claim Grid (6-col) | `13 / 22 / 17 / 18 / 16 / 14 %` | `#a8424d` `0.75pt` |
| **Leave Application** | Field Rows | `205px` label + `14px` `:` + `1fr` `0.75px` `#000` underline | Bottom rule only |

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
