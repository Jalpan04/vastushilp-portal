"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowLeft, Check, ChevronDown, Copy, Download, FileInput, FileText, Lock, Plus, Printer, Save, Send, Trash2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { AccentButton, FloodButton } from "@/components/ui/Button";
import { BirthdatePicker } from "@/components/ui/BirthdatePicker";
import { AutoGrowTextarea } from "@/components/ui/Inputs";
import { Modal } from "@/components/ui/Modal";
import { VssPrintSheet } from "@/components/ui/PrintHeader";
import { playConfirmationTone } from "@/lib/audio";
import {
  buildCvDocxBlob,
  downloadCvDocx,
  sortPeriodEntriesLatestFirst,
  sortProjectEntriesLatestFirst,
  type CvData,
  type CvPeriodEntry,
  type CvProjectEntry,
} from "@/lib/cv-docx";
import { applyImportedJsonToCv, CV_IMPORT_PROMPT } from "@/lib/cv-import";
import { copyTextToClipboard, formatDateTime } from "@/lib/format";
import { usePresence } from "@/lib/usePresence";

const CV_DRAFT_KEY = "sangath_cv_draft_v1";

function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `cv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

const emptyPeriod = (): CvPeriodEntry => ({ id: makeId(), period: "", details: "" });
const emptyProject = (): CvProjectEntry => ({ id: makeId(), year: "", category: "", project: "" });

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
  const [draftCandidate, setDraftCandidate] = useState<CvData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [promptCopied, setPromptCopied] = useState(false);
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [exportPos, setExportPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const exportBtnRef = useRef<HTMLButtonElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const exportPresence = usePresence(exportOpen, 145);

  useEffect(() => {
    if (!exportOpen) return;
    const sync = () => {
      const r = exportBtnRef.current?.getBoundingClientRect();
      if (!r) return;
      setExportPos({
        top: r.top - 6,
        left: Math.max(8, Math.min(r.right - 188, window.innerWidth - 196)),
      });
    };
    sync();
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!exportBtnRef.current?.contains(t) && !exportMenuRef.current?.contains(t)) {
        setExportOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportOpen(false);
    };
    window.addEventListener("scroll", sync, true);
    window.addEventListener("resize", sync);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", sync, true);
      window.removeEventListener("resize", sync);
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [exportOpen]);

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
          try {
            const raw = localStorage.getItem(CV_DRAFT_KEY);
            if (raw) {
              const draft = JSON.parse(raw) as CvData;
              if (JSON.stringify(draft) !== JSON.stringify(d.cv)) {
                setDraftCandidate(draft);
              }
            }
          } catch {}
        } else {
          let restored = false;
          try {
            const raw = localStorage.getItem(CV_DRAFT_KEY);
            if (raw) {
              const draft = JSON.parse(raw) as CvData;
              setCv({
                ...defaultCv(user),
                ...draft,
                education: draft.education?.length ? sortPeriodEntriesLatestFirst(draft.education) : [emptyPeriod()],
                employment: draft.employment?.length ? sortPeriodEntriesLatestFirst(draft.employment) : [emptyPeriod()],
                memberships: draft.memberships?.length ? draft.memberships : [""],
                projects: normalizeProjects(draft.projects),
              });
              setDirty(true);
              restored = true;
            }
          } catch {}
          if (!restored) {
            setCv(defaultCv(user));
            setDirty(false);
          }
          setUpdatedAt(null);
        }
        if (d?.cv) setDirty(false);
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
      const { blob, filename } = await buildCvDocxBlob(payload);
      const fd = new FormData();
      fd.append("data", JSON.stringify(payload));
      fd.append("docx", new File([blob], filename, { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));

      const res = await fetch("/api/cv", {
        method: "PUT",
        body: fd,
      });
      const data = (await res.json()) as { ok?: boolean; updated_at?: string; error?: string };
      if (!res.ok) {
        toast(data.error || "Could not send CV");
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
      try {
        localStorage.removeItem(CV_DRAFT_KEY);
      } catch {}
      playConfirmationTone();
      toast("CV sent to Admin");
    } catch {
      toast("Could not generate or send Word CV");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDraft = () => {
    try {
      localStorage.setItem(CV_DRAFT_KEY, JSON.stringify(buildSortedPayload()));
      toast("Draft saved");
    } catch {
      toast("Could not save draft");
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
    const ok = await copyTextToClipboard(CV_IMPORT_PROMPT);
    if (ok) {
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 1800);
    } else {
      toast("Could not copy prompt");
    }
  };

  const handleImportJson = () => {
    setImportError("");
    try {
      const { data, stats } = applyImportedJsonToCv(importText, cv);
      setCv({
        ...data,
        education: data.education.length > 0 ? data.education : [emptyPeriod()],
        employment: data.employment.length > 0 ? data.employment : [emptyPeriod()],
        memberships: data.memberships.length > 0 ? data.memberships : [""],
        projects: data.projects.length > 0 ? data.projects : [emptyProject()],
      });

      const summaryParts: string[] = [];
      if (stats.educationCount > 0) summaryParts.push(`${stats.educationCount} edu`);
      if (stats.employmentCount > 0) summaryParts.push(`${stats.employmentCount} jobs`);
      if (stats.projectCount > 0) summaryParts.push(`${stats.projectCount} projects`);

      setDirty(true);
      setImportOpen(false);
      setImportText("");
      playConfirmationTone();
      toast(
        summaryParts.length > 0
          ? `Populated (${summaryParts.join(", ")}) — click Send CV`
          : "CV populated — review and click Send CV"
      );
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
        <Link href="/work" className="link-underline muted text-xs row" style={{ gap: 5, display: "inline-flex" }}>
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
            <Link href="/work" className="btn btn-hairline btn-sm">Back</Link>
          </div>
        </div>
      ) : loading ? (
        <div className="card no-print stack-md" style={{ padding: 28 }}>
          <div className="skeleton-bar" />
          <div className="skeleton-bar short" />
        </div>
      ) : (
        <form onSubmit={(e) => void handleSave(e)} className="stack-lg no-print">
          {draftCandidate && (
            <div className="banner" style={{ alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <span className="text-sm">You have a newer unsent local draft saved on this browser.</span>
              <div className="row" style={{ gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-hairline btn-sm"
                  onClick={() => {
                    try {
                      localStorage.removeItem(CV_DRAFT_KEY);
                    } catch {}
                    setDraftCandidate(null);
                  }}
                >
                  Discard
                </button>
                <button
                  type="button"
                  className="btn btn-ink btn-sm"
                  onClick={() => {
                    setCv({
                      ...defaultCv(user),
                      ...draftCandidate,
                      education: draftCandidate.education?.length ? sortPeriodEntriesLatestFirst(draftCandidate.education) : [emptyPeriod()],
                      employment: draftCandidate.employment?.length ? sortPeriodEntriesLatestFirst(draftCandidate.employment) : [emptyPeriod()],
                      memberships: draftCandidate.memberships?.length ? draftCandidate.memberships : [""],
                      projects: normalizeProjects(draftCandidate.projects),
                    });
                    setDirty(true);
                    setDraftCandidate(null);
                    toast("Draft restored");
                  }}
                >
                  Restore draft
                </button>
              </div>
            </div>
          )}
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

          {/* Single Bottom Action Bar (Save Draft + Export + Save CV) */}
          <div className="row-between">
            <span className="tabular muted text-xs">
              {dirty ? "Changes not yet saved" : updatedAt ? `Last saved ${formatDateTime(updatedAt)}` : ""}
            </span>
            <div className="row" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn btn-hairline btn-sm"
                onClick={handleSaveDraft}
              >
                <Save size={14} strokeWidth={1.65} /> Save Draft
              </button>
              <button
                ref={exportBtnRef}
                type="button"
                className="btn btn-hairline btn-sm"
                disabled={exporting}
                aria-haspopup="menu"
                aria-expanded={exportOpen}
                onClick={() => setExportOpen((o) => !o)}
              >
                <Download size={14} strokeWidth={1.65} />
                <span>{exporting ? "Exporting..." : "Export"}</span>
                <ChevronDown size={13} strokeWidth={1.65} />
              </button>
              <AccentButton type="submit" loading={saving}>
                {saving ? (
                  "Sending..."
                ) : !dirty && updatedAt ? (
                  <span className="row" style={{ gap: 6 }}>
                    <Check size={14} strokeWidth={1.8} /> Sent
                  </span>
                ) : (
                  <span className="row" style={{ gap: 6 }}>
                    <Send size={14} strokeWidth={1.65} /> Send CV
                  </span>
                )}
              </AccentButton>
            </div>
          </div>

          {exportPresence.mounted &&
            createPortal(
              <div
                ref={exportMenuRef}
                role="menu"
                className={`select-menu ${exportPresence.closing ? "closing" : ""}`}
                style={{
                  position: "fixed",
                  top: exportPos.top,
                  left: exportPos.left,
                  width: 188,
                  right: "auto",
                  maxHeight: "none",
                  zIndex: 560,
                  padding: 4,
                  transform: "translateY(-100%)",
                  transformOrigin: "bottom right",
                }}
              >
                <button
                  type="button"
                  role="menuitem"
                  className="select-option"
                  onClick={() => {
                    setExportOpen(false);
                    void handleDownloadWord();
                  }}
                >
                  <span className="row" style={{ gap: 8 }}>
                    <FileText size={14} strokeWidth={1.65} /> Word (.docx)
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="select-option"
                  onClick={() => {
                    setExportOpen(false);
                    window.print();
                  }}
                >
                  <span className="row" style={{ gap: 8 }}>
                    <Printer size={14} strokeWidth={1.65} /> PDF / Print
                  </span>
                </button>
              </div>,
              document.body
            )}
        </form>
      )}

      {/* Official VSS Print Sheet — Clean, Borderless Personal Details, Sorted Latest -> Oldest, No Empty Fields, No Parentheses */}
      <VssPrintSheet>
        <div style={{ textAlign: "center", marginBottom: 14 }}>
          <div className="vss-sheet-title">CURRICULUM VITAE</div>
          <div style={{ marginTop: 3, color: "#231f20" }}>VSS &nbsp;|&nbsp; Vastushilpa Sangath LLP</div>
        </div>

        {personalPrintPairs.length > 0 && (
          <div className="vss-keep-together">
            <div className="vss-section-heading" style={{ marginBottom: 6 }}>PERSONAL DETAILS</div>
            <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 4 }}>
              <tbody>
                {personalPrintPairs.map(([label, val]) => (
                  <tr key={label}>
                    <td style={{ width: "34%", padding: "3px 0", border: "none", color: "#444444" }}>{label}</td>
                    <td style={{ width: "66%", padding: "3px 0", border: "none", color: "#231f20" }}>{val}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {eduPrintRows.length > 0 && (
          <div className="vss-keep-together">
            <div className="vss-section-heading" style={{ marginTop: 14, marginBottom: 5 }}>EDUCATION</div>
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
          </div>
        )}

        {empPrintRows.length > 0 && (
          <div className="vss-keep-together">
            <div className="vss-section-heading" style={{ marginTop: 14, marginBottom: 5 }}>EMPLOYMENT HISTORY</div>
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
          </div>
        )}

        {memPrintRows.length > 0 && (
          <div className="vss-keep-together">
            <div className="vss-section-heading" style={{ marginTop: 14, marginBottom: 5 }}>PROFESSIONAL MEMBERSHIPS</div>
            <table className="vss-red-table">
              <tbody>
                {memPrintRows.map((m, i) => (
                  <tr key={i}>
                    <td>{m}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {projPrintRows.length > 0 && (
          <div className="vss-keep-together">
            <div className="vss-section-heading" style={{ marginTop: 14, marginBottom: 5 }}>PROJECT EXPERIENCE</div>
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
          </div>
        )}

        {cv.bio.trim() && (
          <div className="vss-keep-together">
            <div className="vss-section-heading" style={{ marginTop: 14, marginBottom: 5 }}>BRIEF DESCRIPTION OF YOURSELF</div>
            <table className="vss-red-table">
              <tbody>
                <tr>
                  <td style={{ minHeight: 56, verticalAlign: "top", whiteSpace: "pre-wrap" }}>
                    {cv.bio.trim()}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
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
