# Sangath Studio Portal — Agent & Engineering Rules

This file is the source of truth for **Project 7** (`Sangath Studio Portal`). Follow every rule below before adding or editing any page, component, API route, or style.

---

## 1. Stack & Verification
- **Stack:** Next.js 15 (App Router), React 19, TypeScript, SQLite (`better-sqlite3`), `lucide-react`, `zod`.
- **Verification:** Run `pnpm run typecheck` (`tsc --noEmit`) after edits.
- **Never run `pnpm build`** while `pnpm dev` is running unless explicitly requested.

---

## 2. Visual & GoodUI Contract
- **Exact Brand Red (`#a8424d` — Mandatory):** Always use `#a8424d` (`rgb(168, 66, 77)` / `A8424D` in OOXML) for `--accent`, double page borders, table borders, calendar terracotta tags, and email signature links — never use `#ab4552`, `#b64756`, or any other red variant.
- **Document Export Parity (PDF & Word `.docx`):** Every exported PDF, Word `.docx`, and blank template must follow `FORMAT_STANDARDS_VSS.md`: A4 (`210×297 mm`), margins `30 mm` top / `20 mm` bottom / `15 mm` left & right (`180 mm` / `10205 dxa` content width), `10 mm` header / `12 mm` footer, upright **SF Pro Display** (`"VSS SF Pro"` in CSS / `"SF Pro Display"` in OOXML), **`10pt`** (`w:sz="20"`) everywhere (`1.15` spacing), **`14×14 mm`** (`504000×504000` EMU) centered Sun logo, **`#a8424d`** double red page border (`1pt`, outer `4 mm`, `2 mm` gap, inner `6 mm`), VSS Red `#a8424d` Bold ALL CAPS section headings (`keepNext`), `0.75pt` `#a8424d` table borders (`1 mm × 2 mm` padding, `<w:tblHeader/>`, `<w:cantSplit/>`), and centered `VASTUSHILPA SANGATH LLP` footer.
- **Light-Only Monochrome:** `#FFFFFF` background, `#FAFAFA` surface, `#000000` ink, `1px` `#E5E5E5` hairlines, rare `#a8424d` accent (`--accent`). Zero dark mode, zero browser-default blue, zero drop shadows.
- **Sharp `0px` Corners:** No `border-radius` anywhere except `.switch-track` (pill) and `.notif-dot` / `.notice-dot` (`50%`).
- **No Vertical Side Bars:** Never add decorative `border-left` / vertical accent bars on cards, rows, list items, or banners.
- **No Subtitles or Filler Copy:** Do not add `.page-sub` subtitles, card descriptions, or boilerplate marketing text.
- **No Emojis:** Zero emojis in code, comments, UI copy, or responses.

---

## 3. Page Layout & Navigation Uniformity
1. **Top-Level / Section Hub Pages** (`Documents`, `Work`, `Onboarding`):
   - Order: `<div className="page-header">` **ABOVE** `<SectionNav />` **ABOVE** page content.
   - Hub cards (`Forms`, `Formats`, `Documents -> Architecture / Engineering / Software & AI`) must use `.grid-3` with `<Link className="card card-interactive form-hub-card">`, `1.4rem` heading (`fontWeight: 400`), and `.row-between` footer (`Open Form` / `Open Format` / `Open Section` + `<ArrowDown size={16} strokeWidth={1.65} className="form-hub-arrow" />`).
2. **Detail Sub-Pages** (`/forms/*`, `/signature`, `/documents/*/*`):
   - Order: `<- Back` link (`ArrowLeft` + `"Back"` — never parent section names) -> `<div className="page-header">` -> content.
   - **Never render `<SectionNav />` inside detail sub-pages.**
3. **Tooltips:** Add `data-tip="..."` on truncated `.ellipsis` elements or icon buttons; [MicroTooltip.tsx](file:///d:/Sangath%20Intenship/Project%207/src/components/ui/MicroTooltip.tsx) renders them via portal. Never re-add CSS `[data-tip]::after` (gets clipped by `overflow: hidden`).
4. **Empty States:** Render `.empty-state` with `<HairlineFigure variant="sheets" | "grid" | "elevation" />` instead of raw empty table rows or plain grey text.

---

## 4. Forms, Inputs, Dates & Shared Helpers
- **Input Context Rule:** Use `.input-box` for all multi-field forms, modals, and filters. Reserve `.input-underline` strictly for single standalone editorial/search fields.
- **IST Local Dates:** Never use `new Date().toISOString().slice(0, 10)` (shifts to yesterday between `00:00–05:30 IST`). Use `todayLocalIso()` from `@/lib/format` and calendar helpers from `@/lib/calendar-utils`.
- **Stable Row Keys:** Dynamic form rows (e.g. Reimbursement, Transmittals) must use a stable `id` (`crypto.randomUUID()`), never array index, so deleting rows never corrupts attached files or state.
- **No Duplicated Maps:** Reuse `FORM_ROUTE`, `FILE_CATEGORY_LABELS`, `statusBadgeClass`, `formatDate`, `formatDateTime`, and `formatCurrency` from `@/lib/format`.

---

## 5. Motion & Performance Rules
- **Exit Animations:** All modals, popovers, and dropdown menus must use `usePresence(open, ms)` (`@/lib/usePresence`) + `.closing` CSS exit animations — never hard-unmount with `if (!open) return null`.
- **Gliding Indicators:** `HeaderNav`, `SectionNav`, `Tabs`, and `WeekStrip` must guard initial mount (`ready` state) so active bars never slide in from `x = 0`.
- **Links:** Use `.link-underline` (FancyComponents Comes-In-Goes-Out) for editorial and footer links.
- **Client-Side Filtering & Caching:** Filter small tables (`FileLibraryView`) via `useMemo` instead of refetching on every keystroke. Cache shared read-only endpoints (`counts`, `directory`, `notifications`) and dispatch `sangath:refresh-counts`, `sangath:refresh-notifs`, or `invalidateDirectoryCache()` after mutations.

---

## 6. Domain Naming & Hygiene
- **Canonical UI Terms:** `Documents` (not `Library`), `Meetings` (not `Rooms` in UI), `Reimbursement` (not `Travel Reimbursement`), `Drawing Register` (not `Drawing Number List`), `Formats` (for templates, reports, MOM, and Email Signature).
- **QuickNavDrawer:** Mobile-only (`< 960px` via `.mobile-menu-btn`, hidden on desktop). Keep `Work` and `Documents` flat (no nested `children` sub-lists); fold sub-page terms into `keywords` so Quick Nav search still finds them.
- **No File Bookmarks:** Keep `FileLibraryView` focused on filter, sort, and download (no bookmark/My Desk icons).
- **Modularity:** Extract new Admin tabs or complex editors into `src/components/features/` instead of growing `src/app/admin/page.tsx`.
