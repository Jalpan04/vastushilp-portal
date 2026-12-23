"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, Download, FileInput, Lock, Plus, Printer, Save, Trash2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { AccentButton, FloodButton } from "@/components/ui/Button";
import { BirthdatePicker } from "@/components/ui/BirthdatePicker";
import { AutoGrowTextarea } from "@/components/ui/Inputs";
import { Modal } from "@/components/ui/Modal";
import { VssPrintSheet } from "@/components/ui/PrintHeader";
import { playConfirmationTone } from "@/lib/audio";
import {
  downloadCvDocx,
  sortPeriodEntriesLatestFirst,
  sortProjectEntriesLatestFirst,
  type CvData,
  type CvPeriodEntry,
  type CvProjectEntry,
} from "@/lib/cv-docx";
import { formatDateTime } from "@/lib/format";

function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `cv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

const emptyPeriod = (): CvPeriodEntry => ({ id: makeId(), period: "", details: "" });
const emptyProject = (): CvProjectEntry => ({ id: makeId(), year: "", category: "", project: "" });

const CV_IMPORT_PROMPT = `Extract the resume I attached/pasted into STRICT JSON ONLY using this exact schema. Do not add markdown commentary, explanations, or extra keys.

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

function extractJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON object found. Paste the complete AI output.");
  }
  const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Expected a JSON object matching the CV schema.");
  }
  return parsed as Record<string, unknown>;
}

function normalizeProjects(raw: unknown): CvProjectEntry[] {
  if (!Array.isArray(raw) || raw.length === 0) return [emptyProject()];
  return raw.map((item) => {
    if (typeof item === "string") {
      return { id: makeId(), year: "", category: "", project: item };
    }
    const obj = item as Partial<CvProjectEntry>;
    return {
      id: obj.id || makeId(),
      year: obj.year || "",
      category: obj.category || "",
      project: obj.project || "",
    };
  });
}

function defaultCv(user?: { name: string; email: string; designation?: string; phone?: string } | null): CvData {
  return {
    name: user?.name || "",
    firm: "",
    profession: user?.designation || "",
    dob: "",
    nationality: "Indian",
    yearsExperience: "",
    email: user?.email || "",
    mobile: user?.phone || "",
    education: [emptyPeriod(), emptyPeriod()],
    employment: [emptyPeriod(), emptyPeriod()],
    memberships: [""],
    projects: [emptyProject(), emptyProject()],
    bio: "",
  };
}

function formatDobYmd(iso: string): string {
  if (!iso) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  return m ? `${m[1]}/${m[2]}/${m[3]}` : iso;
}

export default function CvFormPage() {
  const { user, openSignIn } = useAuth();
  const { toast } = useToast();
  const [cv, setCv] = useState<CvData>(() => defaultCv(user));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [promptCopied, setPromptCopied] = useState(false);
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState("");

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    fetch("/api/cv", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { cv?: CvData | null; updated_at?: string | null } | null) => {
        if (!active) return;
        if (d?.cv) {
          setCv({
            ...defaultCv(user),
            ...d.cv,
            education: d.cv.education?.length ? sortPeriodEntriesLatestFirst(d.cv.education) : [emptyPeriod()],
            employment: d.cv.employment?.length ? sortPeriodEntriesLatestFirst(d.cv.employment) : [emptyPeriod()],
            memberships: d.cv.memberships?.length ? d.cv.memberships : [""],
            projects: normalizeProjects(d.cv.projects),
          });
          setUpdatedAt(d.updated_at || null);
        } else {
          setCv(defaultCv(user));
          setUpdatedAt(null);
        }
        setDirty(false);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const patch = <K extends keyof CvData>(key: K, value: CvData[K]) => {
    setCv((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const updatePeriodRow = (
    field: "education" | "employment",
    id: string,
    key: "period" | "details",
    value: string
  ) => {
    setCv((prev) => ({
      ...prev,
      [field]: prev[field].map((row) => (row.id === id ? { ...row, [key]: value } : row)),
    }));
    setDirty(true);
  };

  const addPeriodRow = (field: "education" | "employment") => {
    setCv((prev) => ({ ...prev, [field]: [emptyPeriod(), ...prev[field]] }));
    setDirty(true);
  };

  const removePeriodRow = (field: "education" | "employment", id: string) => {
    setCv((prev) => ({
      ...prev,
      [field]: prev[field].length > 1 ? prev[field].filter((r) => r.id !== id) : [emptyPeriod()],
    }));
    setDirty(true);
  };

  const updateProjectRow = (id: string, key: "year" | "category" | "project", value: string) => {
    setCv((prev) => ({
      ...prev,
      projects: prev.projects.map((row) => (row.id === id ? { ...row, [key]: value } : row)),
    }));
    setDirty(true);
  };

  const addProjectRow = () => {
    setCv((prev) => ({ ...prev, projects: [emptyProject(), ...prev.projects] }));
    setDirty(true);
  };

  const removeProjectRow = (id: string) => {
    setCv((prev) => ({
      ...prev,
      projects: prev.projects.length > 1 ? prev.projects.filter((r) => r.id !== id) : [emptyProject()],
    }));
    setDirty(true);
  };

  const updateMembership = (idx: number, value: string) => {
    setCv((prev) => ({
      ...prev,
      memberships: prev.memberships.map((item, i) => (i === idx ? value : item)),
    }));
    setDirty(true);
  };

  const addMembership = () => {
    setCv((prev) => ({ ...prev, memberships: [...prev.memberships, ""] }));
    setDirty(true);
  };

  const removeMembership = (idx: number) => {
    setCv((prev) => ({
      ...prev,
      memberships: prev.memberships.length > 1 ? prev.memberships.filter((_, i) => i !== idx) : [""],
    }));
    setDirty(true);
  };

  const buildSortedPayload = (): CvData => ({
    ...cv,
    education: sortPeriodEntriesLatestFirst(cv.education),
    employment: sortPeriodEntriesLatestFirst(cv.employment),
    memberships: cv.memberships.map((m) => m.trim()).filter(Boolean),
    projects: sortProjectEntriesLatestFirst(cv.projects),
  });

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const payload = buildSortedPayload();
      const res = await fetch("/api/cv", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; updated_at?: string; error?: string };
      if (!res.ok) {
        toast(data.error || "Could not save CV");
        return;
      }
      setCv({
        ...payload,
        education: payload.education.length ? payload.education : [emptyPeriod()],
        employment: payload.employment.length ? payload.employment : [emptyPeriod()],
        memberships: payload.memberships.length ? payload.memberships : [""],
        projects: payload.projects.length ? payload.projects : [emptyProject()],
      });
      setUpdatedAt(data.updated_at || new Date().toISOString());
      setDirty(false);
      playConfirmationTone();
      toast("CV saved");
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadWord = async () => {
    setExporting(true);
    try {
      await downloadCvDocx(buildSortedPayload());
      toast("Word CV downloaded");
    } catch {
      toast("Could not export Word CV");
    } finally {
      setExporting(false);
    }
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(CV_IMPORT_PROMPT);
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 1800);
    } catch {
      toast("Could not copy prompt");
    }
  };

  const handleImportJson = () => {
    setImportError("");
    try {
      const obj = extractJsonObject(importText);
      const str = (k: string, fallback: string) =>
        typeof obj[k] === "string" ? String(obj[k]).trim() : fallback;

      const nextEdu: CvPeriodEntry[] = Array.isArray(obj.education)
        ? sortPeriodEntriesLatestFirst(
            obj.education
              .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
              .map((x) => ({
                id: makeId(),
                period: typeof x.period === "string" ? x.period.trim() : "",
                details: typeof x.details === "string" ? x.details.trim() : "",
              }))
          )
        : cv.education;

      const nextEmp: CvPeriodEntry[] = Array.isArray(obj.employment)
        ? sortPeriodEntriesLatestFirst(
            obj.employment
              .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
              .map((x) => ({
                id: makeId(),
                period: typeof x.period === "string" ? x.period.trim() : "",
                details: typeof x.details === "string" ? x.details.trim() : "",
              }))
          )
        : cv.employment;

      const nextMem: string[] = Array.isArray(obj.memberships)
        ? obj.memberships.map((m) => (typeof m === "string" ? m.trim() : "")).filter(Boolean)
        : cv.memberships;

      const nextProj: CvProjectEntry[] = Array.isArray(obj.projects)
        ? sortProjectEntriesLatestFirst(
            obj.projects.map((p) => {
              if (typeof p === "string") {
                return { id: makeId(), year: "", category: "", project: p.trim() };
              }
              const r = (p || {}) as Record<string, unknown>;
              return {
                id: makeId(),
                year: typeof r.year === "string" || typeof r.year === "number" ? String(r.year).trim() : "",
                category: typeof r.category === "string" ? r.category.trim() : "",
                project: typeof r.project === "string" ? r.project.trim() : "",
              };
            })
          )
        : cv.projects;

      setCv((prev) => ({
        name: str("name", prev.name),
        firm: str("firm", prev.firm),
        profession: str("profession", prev.profession),
        dob: str("dob", prev.dob),
        nationality: str("nationality", prev.nationality || "Indian"),
        yearsExperience:
          typeof obj.yearsExperience === "number"
            ? String(obj.yearsExperience)
            : str("yearsExperience", prev.yearsExperience),
        email: str("email", prev.email),
        mobile: str("mobile", prev.mobile),
        education: nextEdu.length > 0 ? nextEdu : [emptyPeriod()],
        employment: nextEmp.length > 0 ? nextEmp : [emptyPeriod()],
        memberships: nextMem.length > 0 ? nextMem : [""],
        projects: nextProj.length > 0 ? nextProj : [emptyProject()],
        bio: str("bio", prev.bio),
      }));

      setDirty(true);
      setImportOpen(false);
      setImportText("");
      playConfirmationTone();
      toast("CV populated — review and click Save CV");
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Invalid JSON format.");
    }
  };

  // Print / Export derived clean arrays (sorted latest -> oldest, no blanks, no parenthetical hints)
  const personalPrintPairs: Array<[string, string]> = [
    ["Name", cv.name.trim()],
    ["Firm", cv.firm.trim()],
    ["Profession", cv.profession.trim()],
    ["Date of birth", formatDobYmd(cv.dob).trim()],
    ["Nationality", cv.nationality.trim()],
    ["Years of experience", cv.yearsExperience.trim()],
    ["Email address", cv.email.trim()],
    ["Mobile number", cv.mobile.trim()],
  ].filter(([, val]) => Boolean(val)) as Array<[string, string]>;

  const eduPrintRows = sortPeriodEntriesLatestFirst(cv.education);
  const empPrintRows = sortPeriodEntriesLatestFirst(cv.employment);
  const memPrintRows = cv.memberships.map((m) => m.trim()).filter(Boolean);
  const projPrintRows = sortProjectEntriesLatestFirst(cv.projects);

  return (
    <div className="container page-section">
      <div className="no-print" style={{ marginBottom: 12 }}>
        <Link href="/forms" className="link-underline muted text-xs row" style={{ gap: 5, display: "inline-flex" }}>
          <ArrowLeft size={13} strokeWidth={1.65} /> Back
        </Link>
      </div>

      <div className="page-header no-print">
        <div className="row" style={{ gap: 14 }}>
          <h1 className="page-title">Curriculum Vitae</h1>
          {user && !loading && (
            <span className="tabular muted text-xs">
              {dirty ? "Unsaved changes" : updatedAt ? `Saved · ${formatDateTime(updatedAt)}` : "Not saved yet"}
            </span>
          )}
        </div>
        {user && !loading && (
          <button
            type="button"
            className="btn btn-hairline btn-sm"
            onClick={() => {
              setImportError("");
              setImportOpen(true);
            }}
          >
            <FileInput size={14} strokeWidth={1.65} /> Import from Resume
          </button>
        )}
      </div>

      {!user ? (
        <div className="access-gate no-print">
          <div className="row" style={{ marginBottom: 10 }}>
            <Lock size={18} strokeWidth={1.65} />
            <h2>Employee Access Required</h2>
          </div>
          <p className="secondary text-sm" style={{ marginBottom: 16 }}>
            Sign in with your studio account to fill, save, and edit your VSS Curriculum Vitae anytime.
          </p>
          <div className="row">
            <FloodButton size="sm" onClick={openSignIn}>Sign In</FloodButton>
            <Link href="/forms" className="btn btn-hairline btn-sm">Back</Link>
          </div>
        </div>
      ) : loading ? (
        <div className="card no-print stack-md" style={{ padding: 28 }}>
          <div className="skeleton-bar" />
          <div className="skeleton-bar short" />
        </div>
      ) : (
        <form onSubmit={(e) => void handleSave(e)} className="stack-lg no-print">
          {/* 1. Personal Details */}
          <section className="card stack-md" style={{ padding: 24 }}>
            <div className="section-label">Personal Details</div>
            <div className="grid-2">
              <label className="field">
                <span className="field-label">Name</span>
                <input
                  required
                  className="input-box"
                  value={cv.name}
                  onChange={(e) => patch("name", e.target.value)}
                  placeholder="Full name"
                />
              </label>
              <label className="field">
                <span className="field-label">Firm</span>
                <input
                  className="input-box"
                  value={cv.firm}
                  onChange={(e) => patch("firm", e.target.value)}
                  placeholder="Leave blank for VSS internal"
                />
              </label>
              <label className="field">
                <span className="field-label">Profession</span>
                <input
                  className="input-box"
                  value={cv.profession}
                  onChange={(e) => patch("profession", e.target.value)}
                  placeholder="e.g. Architect, Structural Engineer"
                />
              </label>
              <BirthdatePicker
                label="Date of Birth"
                value={cv.dob}
                onChange={(v) => patch("dob", v)}
              />
              <label className="field">
                <span className="field-label">Nationality</span>
                <input
                  className="input-box"
                  value={cv.nationality}
                  onChange={(e) => patch("nationality", e.target.value)}
                  placeholder="Indian"
                />
              </label>
              <label className="field">
                <span className="field-label">Years of Experience</span>
                <input
                  className="input-box tabular"
                  value={cv.yearsExperience}
                  onChange={(e) => patch("yearsExperience", e.target.value)}
                  placeholder="e.g. 5"
                />
              </label>
              <label className="field">
                <span className="field-label">Email Address</span>
                <input
                  type="email"
                  className="input-box"
                  value={cv.email}
                  onChange={(e) => patch("email", e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">Mobile Number</span>
                <input
                  className="input-box tabular"
                  value={cv.mobile}
                  onChange={(e) => patch("mobile", e.target.value)}
                  placeholder="+91 ..."
                />
              </label>
            </div>
          </section>

          {/* 2. Education (Latest to Oldest) */}
          <section className="card stack-md" style={{ padding: 24 }}>
            <div className="row-between">
              <div className="section-label">Education</div>
              <button type="button" className="btn btn-hairline btn-sm" onClick={() => addPeriodRow("education")}>
                <Plus size={14} strokeWidth={1.65} /> Add Degree
              </button>
            </div>
            <div className="stack-sm">
              {cv.education.map((row) => (
                <div key={row.id} style={{ display: "grid", gridTemplateColumns: "180px 1fr auto", gap: 10, alignItems: "center" }}>
                  <input
                    className="input-box tabular"
                    value={row.period}
                    onChange={(e) => updatePeriodRow("education", row.id, "period", e.target.value)}
                    placeholder="2018–2023"
                  />
                  <input
                    className="input-box"
                    value={row.details}
                    onChange={(e) => updatePeriodRow("education", row.id, "details", e.target.value)}
                    placeholder="B.Arch, CEPT University, Ahmedabad"
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => removePeriodRow("education", row.id)}
                    aria-label="Remove education row"
                  >
                    <Trash2 size={14} strokeWidth={1.65} />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Employment History (Latest to Oldest) */}
          <section className="card stack-md" style={{ padding: 24 }}>
            <div className="row-between">
              <div className="section-label">Employment History</div>
              <button type="button" className="btn btn-hairline btn-sm" onClick={() => addPeriodRow("employment")}>
                <Plus size={14} strokeWidth={1.65} /> Add Role
              </button>
            </div>
            <div className="stack-sm">
              {cv.employment.map((row) => (
                <div key={row.id} style={{ display: "grid", gridTemplateColumns: "180px 1fr auto", gap: 10, alignItems: "center" }}>
                  <input
                    className="input-box tabular"
                    value={row.period}
                    onChange={(e) => updatePeriodRow("employment", row.id, "period", e.target.value)}
                    placeholder="2023–present"
                  />
                  <input
                    className="input-box"
                    value={row.details}
                    onChange={(e) => updatePeriodRow("employment", row.id, "details", e.target.value)}
                    placeholder="Architect, Vastushilpa Sangath LLP, Ahmedabad"
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => removePeriodRow("employment", row.id)}
                    aria-label="Remove employment row"
                  >
                    <Trash2 size={14} strokeWidth={1.65} />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Project Experience (Year, Project Category, Project) */}
          <section className="card stack-md" style={{ padding: 24 }}>
            <div className="row-between">
              <div className="section-label">Project Experience</div>
              <button type="button" className="btn btn-hairline btn-sm" onClick={addProjectRow}>
                <Plus size={14} strokeWidth={1.65} /> Add Project
              </button>
            </div>
            <div className="stack-sm">
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "120px 220px 1fr 36px",
                  gap: 10,
                }}
              >
                <span className="field-label">Year</span>
                <span className="field-label">Project Category</span>
                <span className="field-label">Project</span>
                <span />
              </div>
              {cv.projects.map((row) => (
                <div
                  key={row.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "120px 220px 1fr auto",
                    gap: 10,
                    alignItems: "center",
                  }}
                >
                  <input
                    className="input-box tabular"
                    value={row.year}
                    onChange={(e) => updateProjectRow(row.id, "year", e.target.value)}
                    placeholder="2026"
                  />
                  <input
                    className="input-box"
                    value={row.category}
                    onChange={(e) => updateProjectRow(row.id, "category", e.target.value)}
                    placeholder="e.g. Cultural, Housing"
                  />
                  <input
                    className="input-box"
                    value={row.project}
                    onChange={(e) => updateProjectRow(row.id, "project", e.target.value)}
                    placeholder="e.g. Ikshana Club House, Ahmedabad"
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => removeProjectRow(row.id)}
                    aria-label="Remove project"
                  >
                    <Trash2 size={14} strokeWidth={1.65} />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* 5. Professional Memberships */}
          <section className="card stack-md" style={{ padding: 24 }}>
            <div className="row-between">
              <div className="section-label">Professional Memberships</div>
              <button type="button" className="btn btn-hairline btn-sm" onClick={addMembership}>
                <Plus size={14} strokeWidth={1.65} /> Add
              </button>
            </div>
            <div className="stack-sm">
              {cv.memberships.map((m, idx) => (
                <div key={idx} className="row" style={{ flexWrap: "nowrap", gap: 8 }}>
                  <input
                    className="input-box"
                    value={m}
                    onChange={(e) => updateMembership(idx, e.target.value)}
                    placeholder="e.g. Council of Architecture, IIA"
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => removeMembership(idx)}
                    aria-label="Remove membership"
                  >
                    <Trash2 size={14} strokeWidth={1.65} />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* 6. Brief Description */}
          <section className="card stack-md" style={{ padding: 24 }}>
            <div className="section-label">Brief Description of Yourself</div>
            <AutoGrowTextarea
              rows={4}
              value={cv.bio}
              onChange={(v) => patch("bio", v)}
              placeholder="Write a concise studio bio..."
            />
          </section>

          {/* Single Bottom Action Bar (All Export & Save Actions Together) */}
          <div className="row-between">
            <span className="tabular muted text-xs">
              {dirty ? "Changes not yet saved" : updatedAt ? `Last saved ${formatDateTime(updatedAt)}` : ""}
            </span>
            <div className="row" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn btn-hairline btn-sm"
                disabled={exporting}
                onClick={() => void handleDownloadWord()}
              >
                <Download size={14} strokeWidth={1.65} /> {exporting ? "Exporting..." : "Word (.docx)"}
              </button>
              <button type="button" className="btn btn-hairline btn-sm" onClick={() => window.print()}>
                <Printer size={14} strokeWidth={1.65} /> PDF / Print
              </button>
              <AccentButton type="submit" loading={saving}>
                {saving ? (
                  "Saving..."
                ) : !dirty && updatedAt ? (
                  <span className="row" style={{ gap: 6 }}>
                    <Check size={14} strokeWidth={1.8} /> Saved
                  </span>
                ) : (
                  <span className="row" style={{ gap: 6 }}>
                    <Save size={14} strokeWidth={1.65} /> Save CV
                  </span>
                )}
              </AccentButton>
            </div>
          </div>
        </form>
      )}

      {/* Official VSS Print Sheet — Clean, Borderless Personal Details, Sorted Latest -> Oldest, No Empty Fields, No Parentheses */}
      <VssPrintSheet>
        <div style={{ textAlign: "center", marginBottom: 14 }}>
          <div style={{ fontSize: "12pt", fontWeight: 400, letterSpacing: "0.02em" }}>CURRICULUM VITAE</div>
          <div style={{ fontSize: "9.5pt", marginTop: 3 }}>VSS &nbsp;|&nbsp; Vastushilpa Sangath LLP</div>
        </div>

        {personalPrintPairs.length > 0 && (
          <>
            <div style={{ fontSize: "9.5pt", fontWeight: 600, marginBottom: 6 }}>PERSONAL DETAILS</div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "9.5pt", marginBottom: 4 }}>
              <tbody>
                {personalPrintPairs.map(([label, val]) => (
                  <tr key={label}>
                    <td style={{ width: "34%", padding: "3px 0", border: "none", color: "#444444" }}>{label}</td>
                    <td style={{ width: "66%", padding: "3px 0", border: "none", color: "#231f20" }}>{val}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {eduPrintRows.length > 0 && (
          <>
            <div style={{ fontSize: "9.5pt", fontWeight: 600, marginTop: 14, marginBottom: 5 }}>EDUCATION</div>
            <table className="vss-red-table">
              <tbody>
                {eduPrintRows.map((e) => (
                  <tr key={e.id}>
                    <td style={{ width: "22%" }}>{e.period}</td>
                    <td style={{ width: "78%" }}>{e.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {empPrintRows.length > 0 && (
          <>
            <div style={{ fontSize: "9.5pt", fontWeight: 600, marginTop: 14, marginBottom: 5 }}>EMPLOYMENT HISTORY</div>
            <table className="vss-red-table">
              <tbody>
                {empPrintRows.map((e) => (
                  <tr key={e.id}>
                    <td style={{ width: "22%" }}>{e.period}</td>
                    <td style={{ width: "78%" }}>{e.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {memPrintRows.length > 0 && (
          <>
            <div style={{ fontSize: "9.5pt", fontWeight: 600, marginTop: 14, marginBottom: 5 }}>PROFESSIONAL MEMBERSHIPS</div>
            <table className="vss-red-table">
              <tbody>
                {memPrintRows.map((m, i) => (
                  <tr key={i}>
                    <td>{m}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {projPrintRows.length > 0 && (
          <>
            <div style={{ fontSize: "9.5pt", fontWeight: 600, marginTop: 14, marginBottom: 5 }}>PROJECT EXPERIENCE</div>
            <table className="vss-red-table">
              <thead>
                <tr>
                  <th style={{ width: "14%", textAlign: "left" }}>YEAR</th>
                  <th style={{ width: "27%", textAlign: "left" }}>PROJECT CATEGORY</th>
                  <th style={{ width: "59%", textAlign: "left" }}>PROJECT</th>
                </tr>
              </thead>
              <tbody>
                {projPrintRows.map((p) => (
                  <tr key={p.id}>
                    <td>{p.year}</td>
                    <td>{p.category}</td>
                    <td>{p.project}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {cv.bio.trim() && (
          <>
            <div style={{ fontSize: "9.5pt", fontWeight: 600, marginTop: 14, marginBottom: 5 }}>BRIEF DESCRIPTION OF YOURSELF</div>
            <table className="vss-red-table">
              <tbody>
                <tr>
                  <td style={{ minHeight: 56, verticalAlign: "top", whiteSpace: "pre-wrap", padding: "8px 8px" }}>
                    {cv.bio.trim()}
                  </td>
                </tr>
              </tbody>
            </table>
          </>
        )}
      </VssPrintSheet>

      {/* AI Prompt Resume Import Modal (Zero API cost, strictly typed JSON paste) */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import from Existing Resume"
        subtitle="Upload your resume to any AI chat with this exact prompt, then paste the JSON output below."
        size="lg"
        footer={
          <div className="row" style={{ justifyContent: "flex-end", width: "100%", gap: 8 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setImportOpen(false)}>
              Cancel
            </button>
            <FloodButton size="sm" onClick={handleImportJson} disabled={!importText.trim()}>
              Populate Form
            </FloodButton>
          </div>
        }
      >
        <div className="stack-md">
          <div className="stack-xs">
            <div className="row-between">
              <span className="section-label">1. Copy Exact Prompt</span>
              <button type="button" className="btn btn-hairline btn-sm" onClick={() => void handleCopyPrompt()}>
                {promptCopied ? <Check size={13} strokeWidth={1.8} /> : <Copy size={13} strokeWidth={1.65} />}
                <span>{promptCopied ? "Copied" : "Copy Prompt"}</span>
              </button>
            </div>
            <pre
              className="tabular"
              style={{
                background: "var(--surface)",
                border: "1px solid var(--hairline)",
                padding: "12px 14px",
                fontSize: "0.75rem",
                lineHeight: 1.5,
                maxHeight: 190,
                overflow: "auto",
                whiteSpace: "pre-wrap",
                fontFamily: "var(--font-mono)",
                color: "var(--ink)",
                margin: 0,
              }}
            >
              {CV_IMPORT_PROMPT}
            </pre>
          </div>

          <div className="stack-xs">
            <span className="section-label">2. Paste AI JSON Output</span>
            <AutoGrowTextarea
              rows={7}
              value={importText}
              onChange={(v) => {
                setImportText(v);
                if (importError) setImportError("");
              }}
              placeholder='{ "name": "...", "education": [...], "employment": [...], "projects": [...] }'
            />
            {importError && (
              <div className="banner" style={{ borderColor: "var(--danger)", color: "var(--danger)", marginTop: 4 }}>
                <span>{importError}</span>
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
