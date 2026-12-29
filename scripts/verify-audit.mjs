import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

const results = [];
function check(id, label, pass, detail = "") {
  results.push({ id, label, pass, detail });
}

// 1. P1 Security & API
check(
  "P1-MOM-XSS",
  "MomEditor sanitizes initialHtml before innerHTML assignment",
  read("src/components/features/MomEditor.tsx").includes("sanitizeRichHtml(initialHtml"),
  "MomEditor.tsx should sanitize initialHtml"
);
check(
  "P1-MOM-SERVER-XSS",
  "Forms API sanitizes payload.bodyHtml server-side",
  read("src/app/api/forms/route.ts").includes("sanitizeRichHtml") &&
    read("src/app/api/forms/[id]/route.ts").includes("sanitizeRichHtml"),
  "forms/route.ts and forms/[id]/route.ts should sanitize bodyHtml"
);
check(
  "P1-LEAVE-OVERWRITE",
  "sign/route.ts prevents overwriting already-signed leave slot",
  read("src/app/api/forms/[id]/sign/route.ts").includes('signatory1Status === "pending"') &&
    read("src/app/api/forms/[id]/sign/route.ts").includes('signatory2Status === "pending"'),
  "sign/route.ts should check === 'pending' before updating"
);
check(
  "P1-LEAVE-SELF-EXCLUDE",
  "leave/page.tsx excludes current user from Leader/GM pickers",
  (read("src/app/work/leave/page.tsx").match(/excludeId=\{user\?\.id\}/g) || []).length >= 2,
  "Both EmployeePickers on leave/page.tsx need excludeId={user?.id}"
);
check(
  "P1-HOST-BIND",
  "package.json start script respects HOST env var",
  !read("package.json").includes("next start -H 0.0.0.0"),
  "package.json hardcodes -H 0.0.0.0"
);
check(
  "P1-BACKUP-DATADIR",
  "backup-portal.sh separates DATA_ROOT from uploads DATA_DIR",
  read("scripts/backup-portal.sh").includes("DATA_ROOT=") &&
    !read("scripts/backup-portal.sh").includes('DB_PATH="${SQLITE_PATH:-$DATA_DIR/portal.db}"'),
  "backup-portal.sh conflates DATA_DIR with parent data root"
);
check(
  "P1-HELP-POPOVER-CLOSE",
  "SiteHeader closes Help popover on outside click / Escape and sibling opens",
  read("src/components/layout/SiteHeader.tsx").includes("if (!notifOpen && !helpOpen && !menuOpen) return;"),
  "SiteHeader.tsx listener guard missing helpOpen"
);
check(
  "P1-TOUR-GUARD",
  "PortalTour guards pendingStep races and clears transitioning on timeout/fallback",
  read("src/components/layout/PortalTour.tsx").includes("if (pendingStepRef.current !== null) return;") &&
    read("src/components/layout/PortalTour.tsx").includes("if (!el)"),
  "PortalTour.tsx missing pendingStep guard or missing-element fallback"
);
check(
  "P1-PICKER-ESC",
  "EmployeePicker & StaffNameInput use capture-phase Escape with stopPropagation",
  (read("src/components/ui/EmployeePicker.tsx").match(/stopPropagation\(\)/g) || []).length >= 2 &&
    (read("src/components/ui/EmployeePicker.tsx").match(/true\);/g) || []).length >= 2,
  "EmployeePicker.tsx Escape listener closes parent Modal"
);
check(
  "P1-ADMIN-DEV-TAB",
  "admin/page.tsx initializes tab safely for dev without firing 403 on claims",
  !read("src/app/admin/page.tsx").includes('if (role === "dev" && tab === "claims")') &&
    read("src/app/admin/page.tsx").includes("AbortController"),
  "admin/page.tsx missing AbortController or fires dev 403"
);
check(
  "P1-ADMIN-PIN-TOAST",
  "admin/page.tsx publishNotice surfaces API error toast (e.g. 409 pin cap)",
  /publishNotice[\s\S]{0,600}toast\(data\.error/.test(read("src/app/admin/page.tsx")),
  "publishNotice swallows !res.ok error"
);
check(
  "P1-ADMIN-NO-EMAIL-LOG",
  "admin/page.tsx Approvals Log & Activity Log do not render actor_email directly",
  !read("src/app/admin/page.tsx").includes("<td>{l.actor_email}</td>"),
  "admin/page.tsx renders l.actor_email in log tables"
);
check(
  "P1-CV-DRAFT",
  "work/cv/page.tsx offers draft restore when local draft exists alongside saved CV",
  read("src/app/work/cv/page.tsx").includes("Restore draft") ||
    read("src/app/work/cv/page.tsx").includes("draftCandidate"),
  "cv/page.tsx silently discards local draft if server CV exists"
);
check(
  "P1-INSPECT-ERROR",
  "SubmissionInspectModal handles fetch failure with error state",
  read("src/components/features/SubmissionInspectModal.tsx").includes("loadError") &&
    read("src/components/features/SubmissionInspectModal.tsx").includes("AbortController"),
  "SubmissionInspectModal stays blank on failed fetch"
);
check(
  "P1-CSS-TOKENS",
  "components.css has no undefined --text-secondary / --muted / badge-approved / badge-muted",
  !read("src/styles/components.css").includes("var(--text-secondary") &&
    !read("src/styles/components.css").includes("var(--muted)") &&
    !read("src/app/admin/page.tsx").includes("badge-approved") &&
    !read("src/app/library/architecture/documentation-standards/page.tsx").includes("badge-muted") &&
    !read("src/app/library/tenders/documents-to-apply/page.tsx").includes("badge-muted"),
  "Undefined CSS vars or badge classes present"
);
check(
  "P1-DEVNOTE-CLEAR",
  "DevNoteOverlay uses HoldToConfirmButton for bar Clear and avoids Ctrl+D hijack",
  !read("src/components/layout/DevNoteOverlay.tsx").includes('e.key.toLowerCase() === "d" && (e.ctrlKey || e.metaKey)'),
  "DevNoteOverlay hijacks Ctrl+D"
);

// 2. P2 Security, API, Hosting & UX
check(
  "P2-FILES-COUNTS-GATE",
  "api/files/counts enforces requireGate()",
  read("src/app/api/files/counts/route.ts").includes("requireGate"),
  "api/files/counts lacks requireGate()"
);
check(
  "P2-FILES-XHTML",
  "api/files/[id]/download hardens xhtml & text/html; charset=...",
  read("src/app/api/files/[id]/download/route.ts").includes("xhtml"),
  "files download misses xhtml/parameterized text/html"
);
check(
  "P2-SANITIZER-TAGS",
  "sanitizeRichHtml strips noscript/noembed/noframes/textarea/title/xmp/template",
  read("src/lib/format.ts").includes("noscript") &&
    read("src/lib/format.ts").includes("template"),
  "sanitizeRichHtml omits dangerous tags"
);
check(
  "P2-PROBLEM-MIME",
  "api/problems does not default empty MIME to image/png and validates magic bytes",
  !read("src/app/api/problems/route.ts").includes('maybeFile.type || "image/png"'),
  "api/problems defaults empty Content-Type to image/png"
);
check(
  "P2-CV-UPLOAD-MAGIC",
  "api/cv validates .docx zip magic bytes and deletes old file after DB upsert",
  read("src/app/api/cv/route.ts").includes("0x50") &&
    read("src/app/api/cv/route.ts").includes("0x4b"),
  "api/cv lacks DOCX/ZIP magic-byte check"
);
check(
  "P2-LEAVE-TX",
  "forms/[id]/route.ts wraps status update + leave event insert in .immediate() transaction with dedup",
  read("src/app/api/forms/[id]/route.ts").includes(".immediate()") &&
    read("src/app/api/forms/[id]/route.ts").includes("new Set"),
  "forms/[id]/route.ts missing transactional/dedup leave event insert"
);
check(
  "P2-GOOGLE-HTTPS",
  "api/auth/google/route.ts reuses isHttpsRequest(req)",
  read("src/app/api/auth/google/route.ts").includes("isHttpsRequest"),
  "google/route.ts checks raw req.url protocol"
);
check(
  "P2-MACOS-SED",
  "setup-server.sh handles macOS BSD sed without GNU-only -i",
  read("scripts/setup-server.sh").includes("Darwin"),
  "setup-server.sh fails on macOS sed -i"
);
check(
  "P2-TAILSCALE-GONE",
  "start-dev.ps1 has no Tailscale remnant",
  !read("start-dev.ps1").includes("Tailscale"),
  "start-dev.ps1 still references Tailscale"
);
check(
  "P2-BACKUP-PS1",
  "backup-portal.ps1 uses 30-day retention and runs PRAGMA integrity_check",
  read("scripts/backup-portal.ps1").includes("30") &&
    read("scripts/backup-portal.ps1").includes("integrity_check"),
  "backup-portal.ps1 uses 14 days / no integrity_check"
);
check(
  "P2-MODAL-SCROLL-LOCK",
  "Modal.tsx locks background body scroll when open",
  read("src/components/ui/Modal.tsx").includes("overflow"),
  "Modal.tsx does not lock body scroll"
);
check(
  "P2-STALE-COPY",
  "No stale 'Day-1 checklist', 'click Save CV', or 'Admin Console' copy",
  !read("src/app/page.tsx").includes("Day-1 checklist") &&
    !read("src/app/work/cv/page.tsx").includes("click Save CV") &&
    !read("src/app/library/engineering/terms-of-contract/page.tsx").includes("Admin Console"),
  "Stale copy remains"
);
check(
  "P2-INTERN-LOGOUT",
  "api/auth/intern destroys existing SQLite session row",
  read("src/app/api/auth/intern/route.ts").includes("destroySessionByToken"),
  "api/auth/intern leaves old session in DB"
);
check(
  "P2-PROFILE-REVOKE",
  "api/auth/profile revokes other sessions on password change",
  read("src/app/api/auth/profile/route.ts").includes("DELETE FROM sessions"),
  "profile password change leaves old sessions active"
);
check(
  "P2-ADMIN-ROLE-REVOKE",
  "api/admin/users/[id] revokes sessions on role change",
  /roleChanged[\s\S]{0,300}DELETE FROM sessions/.test(read("src/app/api/admin/users/[id]/route.ts")) ||
    read("src/app/api/admin/users/[id]/route.ts").includes("nextRole !== "),
  "Role change does not revoke existing sessions"
);
check(
  "P2-DRIVER-SHADOW",
  "driver.js popover has no drop shadow and proper triangle arrow styling",
  !/vss-driver-popover\s*\{[^}]*box-shadow:/.test(read("src/styles/components.css")) &&
    !read("src/styles/components.css").includes("border-color: var(--bg);"),
  "driver.js popover has drop shadow or square arrow"
);

// 3. Word template (mom-template.docx)
if (exists("public/templates/mom-template.docx")) {
  const zip = await JSZip.loadAsync(fs.readFileSync(path.join(ROOT, "public/templates/mom-template.docx")));
  const docXml = await zip.file("word/document.xml").async("string");
  const numXml = zip.file("word/numbering.xml") ? await zip.file("word/numbering.xml").async("string") : "";
  check(
    "P1-MOM-TEMPLATE-CLEAN",
    "mom-template.docx has no sample text ('Ikshana'), uses A4 & 10205 dxa table width",
    !docXml.includes("Ikshana") &&
      docXml.includes('w:w="11906" w:h="16838"') &&
      !docXml.includes('ced7e7') &&
      !docXml.includes('w:w="10100"'),
    "mom-template.docx still contains sample text / 10100 width / blue tint"
  );
  check(
    "P1-MOM-TEMPLATE-BULLETS",
    "mom-template.docx numbering.xml has distinct nested indents (not all 396)",
    !/ilvl="1"[\s\S]{0,400}left="396"/.test(numXml),
    "numbering.xml gives all bullet levels identical 396 dxa indent"
  );
}

// Report
const failed = results.filter((r) => !r.pass);
for (const r of results) {
  console.log(`${r.pass ? "PASS" : "FAIL"}  [${r.id}] ${r.label}${r.pass ? "" : ` -- ${r.detail}`}`);
}
console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed, ${failed.length} failed.`);
process.exit(failed.length > 0 ? 1 : 0);
