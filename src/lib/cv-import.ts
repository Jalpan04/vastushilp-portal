import {
  sortPeriodEntriesLatestFirst,
  sortProjectEntriesLatestFirst,
  type CvData,
  type CvPeriodEntry,
  type CvProjectEntry,
} from "./cv-docx";

export const CV_IMPORT_PROMPT = `Extract the resume I attached/pasted into STRICT JSON ONLY using this exact schema. Do not add markdown commentary, explanations, or extra keys.

Rules:
- Return ONLY a valid JSON object.
- Sort "education", "employment", and "projects" from LATEST to OLDEST.
- Format "dob" as "YYYY-MM-DD" (or "" if missing).
- If a field is missing from the resume, use "" (or [] for arrays).
- Leave "firm" as "" for internal Vastushilpa Sangath LLP staff.
- For "memberships", return an array of short strings.
- For "projects", extract "year", "category" (e.g. Housing, Cultural, Institutional, Urban Design, Interior), and "project" name/location.
- Keep "bio" as a concise 2 to 4 sentence professional summary in third person (or "" if none).
- Do not include parentheses helper text.

Exact JSON schema:
{
  "name": "",
  "firm": "",
  "profession": "",
  "dob": "",
  "nationality": "Indian",
  "yearsExperience": "",
  "email": "",
  "mobile": "",
  "education": [
    { "period": "2018-2023", "details": "B.Arch, University Name, City" }
  ],
  "employment": [
    { "period": "2023-present", "details": "Role, Firm Name, City" }
  ],
  "memberships": [
    "Council of Architecture"
  ],
  "projects": [
    { "year": "2025", "category": "Cultural", "project": "Project Name, City" }
  ],
  "bio": ""
}`;

const MONTH_MAP: Record<string, string> = {
  jan: "01", january: "01",
  feb: "02", february: "02",
  mar: "03", march: "03",
  apr: "04", april: "04",
  may: "05",
  jun: "06", june: "06",
  jul: "07", july: "07",
  aug: "08", august: "08",
  sep: "09", sept: "09", september: "09",
  oct: "10", october: "10",
  nov: "11", november: "11",
  dec: "12", december: "12",
};

function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `cv-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function pad2(n: string | number): string {
  return String(n).padStart(2, "0");
}

function isValidYmd(y: number, mo: number, d: number): boolean {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

export function normalizeDobToIso(raw: string): string {
  const s = (raw || "").trim();
  if (!s) return "";

  // YYYY-MM-DD or YYYY/MM/DD
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (m && isValidYmd(Number(m[1]), Number(m[2]), Number(m[3]))) {
    return `${m[1]}-${pad2(m[2])}-${pad2(m[3])}`;
  }

  // DD-MM-YYYY or DD/MM/YYYY
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s);
  if (m && isValidYmd(Number(m[3]), Number(m[2]), Number(m[1]))) {
    return `${m[3]}-${pad2(m[2])}-${pad2(m[1])}`;
  }

  // "24th Jun. 1998" / "24 June, 1998"
  m = /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\.?,?\s+(\d{4})$/.exec(s);
  if (m && MONTH_MAP[m[2].toLowerCase()]) {
    const mo = Number(MONTH_MAP[m[2].toLowerCase()]);
    if (isValidYmd(Number(m[3]), mo, Number(m[1]))) {
      return `${m[3]}-${pad2(mo)}-${pad2(m[1])}`;
    }
  }

  // "Jun 24th, 1998" / "June 24 1998"
  m = /^([A-Za-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/.exec(s);
  if (m && MONTH_MAP[m[1].toLowerCase()]) {
    const mo = Number(MONTH_MAP[m[1].toLowerCase()]);
    if (isValidYmd(Number(m[3]), mo, Number(m[2]))) {
      return `${m[3]}-${pad2(mo)}-${pad2(m[2])}`;
    }
  }

  return "";
}

function sanitizeJsonText(input: string): string {
  // Strip zero-width chars
  const s = input.replace(/[\u200B-\u200D\uFEFF]/g, "");

  // Normalize control chars and trailing commas only outside strings
  let out = "";
  let inString = false;
  let escaped = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === "\\") {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === "\n") {
        out += "\\n";
      } else if (ch === "\r") {
        // drop CR inside strings
      } else if (ch === "\t") {
        out += "\\t";
      } else if (ch.charCodeAt(0) < 0x20) {
        // drop illegal ASCII control chars inside JSON strings
      } else {
        out += ch;
      }
    } else {
      if (ch === '"' || ch === "\u201C" || ch === "\u201D") {
        out += '"';
        inString = true;
      } else if (ch === ",") {
        // Skip trailing comma if next non-whitespace char is } or ]
        let j = i + 1;
        while (j < s.length && /\s/.test(s[j])) j++;
        if (s[j] !== "}" && s[j] !== "]") out += ch;
      } else {
        out += ch;
      }
    }
  }
  return out;
}

function findBalancedJsonObject(text: string): string | null {
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
    } else {
      if (ch === '"') inString = true;
      else if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) return text.slice(start, i + 1);
      }
    }
  }
  return null;
}

export function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = (raw || "").trim();
  if (!trimmed) {
    throw new Error("Paste the AI JSON output first.");
  }

  // 1. Prefer the first fenced code block if present (avoids grabbing prose braces after it)
  const fenceMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidateSource = fenceMatch ? fenceMatch[1].trim() : trimmed;

  const balanced = findBalancedJsonObject(candidateSource);
  if (!balanced) {
    throw new Error("No JSON object found. Paste the complete AI output.");
  }

  const normalized = sanitizeJsonText(balanced);
  let parsed: unknown;
  try {
    parsed = JSON.parse(normalized);
  } catch (err) {
    throw new Error(
      err instanceof Error
        ? `Invalid JSON syntax: ${err.message}`
        : "Invalid JSON format."
    );
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Expected a JSON object matching the CV schema.");
  }
  return parsed as Record<string, unknown>;
}

function toCleanString(val: unknown): string {
  if (typeof val === "string") return val.trim();
  if (typeof val === "number" && Number.isFinite(val)) return String(val);
  return "";
}

function pickString(obj: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const s = toCleanString(obj[k]);
    if (s) return s;
  }
  return "";
}

function parsePeriodEntries(raw: unknown, detailFallbackKeys: string[]): CvPeriodEntry[] | null {
  if (!Array.isArray(raw)) return null;
  const rows: CvPeriodEntry[] = [];
  for (const item of raw) {
    if (typeof item === "string") {
      const t = item.trim();
      if (t) rows.push({ id: makeId(), period: "", details: t });
      continue;
    }
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const period = pickString(r, ["period", "year", "years", "dates", "duration"]);
    let details = pickString(r, ["details", "description"]);
    if (!details) {
      details = detailFallbackKeys
        .map((k) => toCleanString(r[k]))
        .filter(Boolean)
        .join(", ");
    }
    if (period || details) {
      rows.push({ id: makeId(), period, details });
    }
  }
  return sortPeriodEntriesLatestFirst(rows);
}

function parseProjectEntries(raw: unknown): CvProjectEntry[] | null {
  if (!Array.isArray(raw)) return null;
  const rows: CvProjectEntry[] = [];
  for (const item of raw) {
    if (typeof item === "string") {
      const t = item.trim();
      if (t) rows.push({ id: makeId(), year: "", category: "", project: t });
      continue;
    }
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const year = pickString(r, ["year", "period", "date"]);
    const category = pickString(r, ["category", "type", "typology", "sector"]);
    const project = pickString(r, ["project", "name", "title", "description"]);
    if (year || category || project) {
      rows.push({ id: makeId(), year, category, project });
    }
  }
  return sortProjectEntriesLatestFirst(rows);
}

export interface CvImportStats {
  personalCount: number;
  educationCount: number;
  employmentCount: number;
  membershipCount: number;
  projectCount: number;
  hasBio: boolean;
}

export function applyImportedJsonToCv(
  rawText: string,
  prev: CvData
): { data: CvData; stats: CvImportStats } {
  const obj = extractJsonObject(rawText);

  const name = pickString(obj, ["name", "fullName", "full_name", "person_name"]);
  const firm = pickString(obj, ["firm", "company", "organization"]);
  const profession = pickString(obj, ["profession", "designation", "role", "title"]);
  const rawDob = pickString(obj, ["dob", "dateOfBirth", "date_of_birth", "birthdate", "birthday"]);
  const dob = normalizeDobToIso(rawDob);
  const nationality = pickString(obj, ["nationality"]);
  const yearsExperience = pickString(obj, ["yearsExperience", "years_experience", "experience"]);
  const email = pickString(obj, ["email", "emailAddress", "email_address"]);
  const mobile = pickString(obj, ["mobile", "phone", "mobileNumber", "mobile_number", "contact"]);
  const bio = pickString(obj, ["bio", "summary", "profile", "brief_description", "about"]);

  const parsedEdu = parsePeriodEntries(obj.education, ["degree", "qualification", "institution", "university", "college", "city"]);
  const parsedEmp = parsePeriodEntries(obj.employment ?? obj.experience, ["role", "position", "company", "firm", "city", "location"]);
  const parsedProj = parseProjectEntries(obj.projects);
  const parsedMem = Array.isArray(obj.memberships)
    ? obj.memberships
        .map((m) => toCleanString(m))
        .filter(Boolean)
    : null;

  const personalCount = [name, firm, profession, dob, nationality, yearsExperience, email, mobile].filter(Boolean).length;

  const data: CvData = {
    name: name || prev.name,
    firm: firm || prev.firm,
    profession: profession || prev.profession,
    dob: dob || prev.dob,
    nationality: nationality || prev.nationality || "Indian",
    yearsExperience: yearsExperience || prev.yearsExperience,
    email: email || prev.email,
    mobile: mobile || prev.mobile,
    education: parsedEdu && parsedEdu.length > 0 ? parsedEdu : prev.education,
    employment: parsedEmp && parsedEmp.length > 0 ? parsedEmp : prev.employment,
    memberships: parsedMem && parsedMem.length > 0 ? parsedMem : prev.memberships,
    projects: parsedProj && parsedProj.length > 0 ? parsedProj : prev.projects,
    bio: bio || prev.bio,
  };

  return {
    data,
    stats: {
      personalCount,
      educationCount: parsedEdu?.length ?? 0,
      employmentCount: parsedEmp?.length ?? 0,
      membershipCount: parsedMem?.length ?? 0,
      projectCount: parsedProj?.length ?? 0,
      hasBio: Boolean(bio),
    },
  };
}
