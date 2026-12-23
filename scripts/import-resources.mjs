import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import JSZip from "jszip";

const PROJECT_ROOT = process.cwd();
const DATA_FILES = path.join(PROJECT_ROOT, "data", "files");
const DB_PATH = path.join(PROJECT_ROOT, "data", "portal.db");

const SOURCE_ROOTS = [
  "d:\\Sangath Intenship\\2.Resources-20261221T123214Z-1-001\\2.Resources",
  "d:\\Sangath Intenship\\2.Resources-20261221T123214Z-1-002\\2.Resources",
  "d:\\Sangath Intenship\\2.Resources-20261221T123214Z-1-003\\2.Resources",
];

const MIME_MAP = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  key: "application/x-iwork-keynote-sffkey",
  pages: "application/x-iwork-pages-sffpages",
  numbers: "application/x-iwork-numbers-sffnumbers",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  psd: "image/vnd.adobe.photoshop",
  zip: "application/zip",
  pln: "application/octet-stream",
  pla: "application/octet-stream",
  mod: "application/octet-stream",
  ifc: "application/octet-stream",
  prf: "application/octet-stream",
};

function getMime(filename) {
  const ext = path.extname(filename).replace(/^\./, "").toLowerCase();
  return MIME_MAP[ext] || "application/octet-stream";
}

function cleanTitle(filename) {
  const base = filename.replace(/\.[^.]+$/, "");
  return base.replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();
}

function sanitizeKey(name) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_+/g, "_");
}

function collectFiles() {
  const found = [];
  for (const root of SOURCE_ROOTS) {
    if (!fs.existsSync(root)) continue;
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else {
          const rel = path.relative(root, full);
          found.push({ full, rel, name: entry.name, size: fs.statSync(full).size });
        }
      }
    };
    walk(root);
  }
  return found;
}

function classify(rel, name) {
  const norm = rel.replace(/\\/g, "/");
  const lower = norm.toLowerCase();
  const baseLower = name.toLowerCase();

  // Skip macOS junk, videos, legacy MOM .DOC, and loose InDesign package internals
  if (baseLower === ".ds_store" || baseLower.endsWith(".mp4")) return null;
  if (lower.includes("/tutorials/")) return null;
  if (lower.includes("4.minutes of meeting") && baseLower.endsWith(".doc")) return null;
  if (lower.includes("dyp report_20260303 folder/")) return null;

  // Root Sun logo -> Graphics & Communication -> Outreach
  if (baseLower === "sun logo_red.png") {
    return { category: "graphics_outreach", subcategory: "Studio Maps & Brand", visibility: "guest" };
  }

  // 1. Forms and Formats
  if (lower.startsWith("1.forms and formats/")) {
    if (lower.includes("a_bad architectural map")) {
      return { category: "graphics_outreach", subcategory: "Studio Maps & Brand", visibility: "guest" };
    }
    if (lower.includes("1.email signature/")) {
      return { category: "template", subcategory: "Email Signature", visibility: "guest" };
    }
    if (lower.includes("2.snag list/")) {
      return { category: "template", subcategory: "Snag List", visibility: "guest" };
    }
    if (lower.includes("3.site visit report/")) {
      return { category: "template", subcategory: "Site Report", visibility: "guest" };
    }
    if (lower.includes("5.tender related formats/")) {
      return { category: "tender", subcategory: "Tender Formats", visibility: "employee" };
    }
    if (lower.includes("6.instagram hiring post template/")) {
      return { category: "graphics_social", subcategory: "Hiring & Social Templates", visibility: "employee" };
    }
    if (lower.includes("7. project report/") && baseLower.endsWith(".pdf")) {
      return { category: "template", subcategory: "Project Report", visibility: "guest" };
    }
    if (lower.includes("9. employee handover form/")) {
      return { category: "form_template", subcategory: "Employee Handover", visibility: "employee" };
    }
    if (baseLower.includes("travel reimbursement")) {
      return { category: "form_template", subcategory: "Reimbursement", visibility: "employee" };
    }
    if (baseLower.includes("gfc_checklist")) {
      return { category: "standard", subcategory: "Drawings & BIM Checklists", visibility: "guest" };
    }
    return { category: "template", subcategory: "Circulars & Letterheads", visibility: "employee" };
  }

  // 2. VSS Drawings Standards
  if (lower.startsWith("2.vss drawings standards/")) {
    if (lower.includes("ref. drawings")) {
      return { category: "reference", subcategory: "Plans, Sections & Elevations", visibility: "guest" };
    }
    return { category: "standard", subcategory: "Drawings & BIM Checklists", visibility: "guest" };
  }

  // 3. VSS Archicad Standards (Volumes 1-4)
  if (lower.startsWith("3. vss archicad standards/")) {
    if (lower.includes("vol1")) return { category: "standard", subcategory: "Training Vol 1", visibility: "guest" };
    if (lower.includes("vol2")) return { category: "standard", subcategory: "Training Vol 2", visibility: "guest" };
    if (lower.includes("vol3")) return { category: "standard", subcategory: "Training Vol 3", visibility: "guest" };
    if (lower.includes("vol4")) return { category: "standard", subcategory: "Training Vol 4", visibility: "guest" };
    return { category: "standard", subcategory: "Archicad Training", visibility: "guest" };
  }

  // 4. AI Resources
  if (lower.startsWith("4.ai resources/")) {
    return { category: "ai_resource", subcategory: "Prompt Bank", visibility: "employee" };
  }

  return null;
}

async function zipIndesignPackage() {
  const folder = "d:\\Sangath Intenship\\2.Resources-20261221T123214Z-1-001\\2.Resources\\1.Forms and Formats\\7. Project Report\\DYP Report_20260303 Folder";
  if (!fs.existsSync(folder)) return null;
  const targetDir = path.join(DATA_FILES, "template");
  fs.mkdirSync(targetDir, { recursive: true });
  const zipName = "DYP_Report_20260303_InDesign_Package.zip";
  const destPath = path.join(targetDir, zipName);
  if (!fs.existsSync(destPath)) {
    const zip = new JSZip();
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.toLowerCase() !== ".ds_store") {
          const rel = path.relative(folder, full).replace(/\\/g, "/");
          zip.file(rel, fs.readFileSync(full));
        }
      }
    };
    walk(folder);
    const buf = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 3 } });
    fs.writeFileSync(destPath, buf);
  }
  return {
    title: "DYP Project Report — InDesign Package (.zip)",
    description: "Packaged InDesign source (.indd, .idml), document fonts, and linked drawings.",
    category: "template",
    subcategory: "Project Report",
    visibility: "employee",
    storageKey: `template/${zipName}`,
    originalName: zipName,
    mimeType: "application/zip",
    sizeBytes: fs.statSync(destPath).size,
  };
}

async function main() {
  const db = new Database(DB_PATH);
  const admin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  const uid = admin ? admin.id : null;

  const insertStmt = db.prepare(
    `INSERT INTO files (title, description, category, subcategory, project_tag, version, storage_type, storage_key, original_name, mime_type, size_bytes, visibility, is_current, uploaded_by)
     VALUES (?, ?, ?, ?, 'General', '1.0', 'local', ?, ?, ?, ?, ?, 1, ?)`
  );
  const existsStmt = db.prepare("SELECT id FROM files WHERE category = ? AND original_name = ?");

  const allFiles = collectFiles();
  const seenKey = new Set();
  const countsByCat = {};
  let inserted = 0;

  for (const f of allFiles) {
    const meta = classify(f.rel, f.name);
    if (!meta) continue;
    const dedupeKey = `${meta.category}::${f.name.toLowerCase()}`;
    if (seenKey.has(dedupeKey)) continue;
    seenKey.add(dedupeKey);

    const catDir = path.join(DATA_FILES, meta.category);
    fs.mkdirSync(catDir, { recursive: true });
    const safeName = sanitizeKey(f.name);
    const destPath = path.join(catDir, safeName);
    fs.copyFileSync(f.full, destPath);
    const storageKey = `${meta.category}/${safeName}`;

    if (!existsStmt.get(meta.category, f.name)) {
      insertStmt.run(
        cleanTitle(f.name),
        "",
        meta.category,
        meta.subcategory,
        storageKey,
        f.name,
        getMime(f.name),
        f.size,
        meta.visibility,
        uid
      );
      inserted++;
      countsByCat[meta.category] = (countsByCat[meta.category] || 0) + 1;
    }
  }

  // Also package DYP Project Report InDesign folder cleanly
  const pkg = await zipIndesignPackage();
  if (pkg && !existsStmt.get(pkg.category, pkg.originalName)) {
    insertStmt.run(
      pkg.title,
      pkg.description,
      pkg.category,
      pkg.subcategory,
      pkg.storageKey,
      pkg.originalName,
      pkg.mimeType,
      pkg.sizeBytes,
      pkg.visibility,
      uid
    );
    inserted++;
    countsByCat[pkg.category] = (countsByCat[pkg.category] || 0) + 1;
  }

  console.log("Imported files:", inserted);
  console.log("By category:", countsByCat);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
