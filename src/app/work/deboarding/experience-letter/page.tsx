"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { FormWorkspace } from "@/components/features/FormWorkspace";
import { FloodButton } from "@/components/ui/Button";
import { DatePicker } from "@/components/ui/DatePicker";
import { StaffNameInput } from "@/components/ui/EmployeePicker";
import { MonthPicker } from "@/components/ui/MonthPicker";
import { AutoGrowTextarea, Select } from "@/components/ui/Inputs";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { playConfirmationTone } from "@/lib/audio";
import { downloadExperienceLetterDocx } from "@/lib/deboarding-docx";
import {
  type ExperienceProjectItem,
  type PronounSet,
} from "@/lib/deboarding";
import { todayLocalIso } from "@/lib/format";

const DRAFT_KEY = "sangath_draft_deboard_experience_v1";

const SALUTATION_OPTIONS = [
  { value: "Mr.", label: "Mr." },
  { value: "Ms.", label: "Ms." },
  { value: "Mx.", label: "Mx." },
];

const PRONOUN_OPTIONS = [
  { value: "he", label: "he / him" },
  { value: "she", label: "she / her" },
  { value: "they", label: "they / them" },
];

function makeProjId(): string {
  return `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function emptyProject(): ExperienceProjectItem {
  return { id: makeProjId(), name: "", bullets: [], description: "" };
}

export default function ExperienceLetterPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [issueDate, setIssueDate] = useState(() => todayLocalIso());
  const [detailIssueDate, setDetailIssueDate] = useState("");
  const [salutation, setSalutation] = useState<"Mr." | "Ms." | "Mx.">("Mr.");
  const [employeeName, setEmployeeName] = useState("");
  const [pronouns, setPronouns] = useState<PronounSet>("he");
  const [designation, setDesignation] = useState("Architect");
  const [fromPeriod, setFromPeriod] = useState("");
  const [toPeriod, setToPeriod] = useState("");
  const [projects, setProjects] = useState<ExperienceProjectItem[]>([emptyProject()]);
  const [signatoryName, setSignatoryName] = useState("Rajeev Kathpalia");
  const [signatoryTitle, setSignatoryTitle] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [exportingWord, setExportingWord] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | undefined>();
  const [editId, setEditId] = useState<string | null>(null);
  const [revisionNote, setRevisionNote] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [designationTouched, setDesignationTouched] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [loadedDraft, setLoadedDraft] = useState(false);

  useEffect(() => {
    if (!user || editId) return;
    setEmployeeName((prev) => prev || user.name || "");
    setDesignation((prev) => (prev === "Architect" && user.designation ? user.designation : prev));
  }, [user, editId]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("edit");
    if (!id) {
      try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (raw) {
          const d = JSON.parse(raw) as Record<string, unknown>;
          if (typeof d.issueDate === "string") setIssueDate(d.issueDate);
          if (typeof d.detailIssueDate === "string") setDetailIssueDate(d.detailIssueDate);
          if (d.salutation === "Mr." || d.salutation === "Ms." || d.salutation === "Mx.") setSalutation(d.salutation);
          if (typeof d.employeeName === "string") setEmployeeName(d.employeeName);
          if (d.pronouns === "he" || d.pronouns === "she" || d.pronouns === "they") setPronouns(d.pronouns);
          if (typeof d.designation === "string") setDesignation(d.designation);
          if (typeof d.fromPeriod === "string") setFromPeriod(d.fromPeriod);
          if (typeof d.toPeriod === "string") setToPeriod(d.toPeriod);
          if (Array.isArray(d.projects) && d.projects.length > 0) setProjects(d.projects as ExperienceProjectItem[]);
          if (typeof d.signatoryName === "string") setSignatoryName(d.signatoryName);
          if (typeof d.signatoryTitle === "string") setSignatoryTitle(d.signatoryTitle);
        }
      } catch {}
      setLoadedDraft(true);
      return;
    }

    setEditId(id);
    fetch(`/api/forms/${encodeURIComponent(id)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { submission?: { revision_note: string; payload?: Record<string, unknown> } } | null) => {
        if (!d?.submission) return;
        setRevisionNote(d.submission.revision_note || "");
        const p = d.submission.payload || {};
        if (typeof p.issueDate === "string") setIssueDate(p.issueDate);
        if (typeof p.detailIssueDate === "string") setDetailIssueDate(p.detailIssueDate);
        if (p.salutation === "Mr." || p.salutation === "Ms." || p.salutation === "Mx.") setSalutation(p.salutation);
        if (typeof p.employeeName === "string") setEmployeeName(p.employeeName);
        if (p.pronouns === "he" || p.pronouns === "she" || p.pronouns === "they") setPronouns(p.pronouns);
        if (typeof p.designation === "string") setDesignation(p.designation);
        if (typeof p.fromPeriod === "string") setFromPeriod(p.fromPeriod);
        if (typeof p.toPeriod === "string") setToPeriod(p.toPeriod);
        if (Array.isArray(p.projects) && p.projects.length > 0) setProjects(p.projects as ExperienceProjectItem[]);
        if (typeof p.signatoryName === "string") setSignatoryName(p.signatoryName);
        if (typeof p.signatoryTitle === "string") setSignatoryTitle(p.signatoryTitle);
      })
      .catch(() => {})
      .finally(() => setLoadedDraft(true));
  }, []);

  useEffect(() => {
    if (!loadedDraft || editId || submittedRef) return;
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          issueDate,
          detailIssueDate,
          salutation,
          employeeName,
          pronouns,
          designation,
          fromPeriod,
          toPeriod,
          projects,
          signatoryName,
          signatoryTitle,
        })
      );
    } catch {}
  }, [
    issueDate,
    detailIssueDate,
    salutation,
    employeeName,
    pronouns,
    designation,
    fromPeriod,
    toPeriod,
    projects,
    signatoryName,
    signatoryTitle,
    editId,
    submittedRef,
    loadedDraft,
  ]);

  const updateProject = (id: string, patch: Partial<ExperienceProjectItem>) => {
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const addBullet = (projId: string) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === projId ? { ...p, bullets: [...p.bullets, ""] } : p))
    );
  };

  const updateBullet = (projId: string, idx: number, val: string) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projId ? { ...p, bullets: p.bullets.map((b, i) => (i === idx ? val : b)) } : p
      )
    );
  };

  const removeBullet = (projId: string, idx: number) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projId ? { ...p, bullets: p.bullets.filter((_, i) => i !== idx) } : p
      )
    );
  };

  const resetForm = () => {
    setIssueDate(todayLocalIso());
    setDetailIssueDate("");
    setSalutation("Mr.");
    setEmployeeName(user?.name || "");
    setPronouns("he");
    setDesignation(user?.designation || "Architect");
    setFromPeriod("");
    setToPeriod("");
    setProjects([emptyProject()]);
    setSignatoryName("Rajeev Kathpalia");
    setSignatoryTitle("");
    setSubmittedRef(undefined);
    setEditId(null);
    setRevisionNote("");
    setNameTouched(false);
    setDesignationTouched(false);
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {}
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeName.trim()) {
      toast("Enter the employee name");
      return;
    }
    setSubmitting(true);
    try {
      const cleanedProjects = projects
        .filter((p) => p.name.trim() || p.description.trim() || p.bullets.some((b) => b.trim()))
        .map((p) => ({
          ...p,
          bullets: p.bullets.map((b) => b.trim()).filter(Boolean),
        }));
      const title = `Experience Certificate — ${employeeName.trim()}`;
      const res = await fetch(editId ? `/api/forms/${editId}` : "/api/forms", {
        method: editId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          form_type: "handover",
          title,
          project_name: cleanedProjects.map((p) => p.name).filter(Boolean).join(", ").slice(0, 140),
          payload: {
            deboardingKind: "experience_letter",
            issueDate,
            detailIssueDate,
            salutation,
            employeeName: employeeName.trim(),
            pronouns,
            designation: designation.trim(),
            fromPeriod,
            toPeriod,
            projects: cleanedProjects,
            signatoryName: signatoryName.trim(),
            signatoryTitle: signatoryTitle.trim(),
          },
        }),
      });
      const data = (await res.json()) as { error?: string; ref_no?: string; submission?: { ref_no: string } };
      if (!res.ok) {
        toast(data.error || "Could not submit experience letter");
        return;
      }
      const ref = data.ref_no || data.submission?.ref_no;
      setSubmittedRef(ref);
      setEditId(null);
      setRevisionNote("");
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {}
      setRefresh((n) => n + 1);
      if (window.location.search) window.history.replaceState(null, "", "/work/deboarding/experience-letter");
      playConfirmationTone();
      toast(editId ? `Resubmitted ${ref || ""}`.trim() : `Submitted ${ref || ""}`.trim());
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadWord = async () => {
    setExportingWord(true);
    try {
      await downloadExperienceLetterDocx({
        issueDate,
        detailIssueDate,
        salutation,
        employeeName,
        pronouns,
        designation,
        fromPeriod,
        toPeriod,
        projects,
        signatoryName,
        signatoryTitle,
      });
      toast("Word document downloaded");
    } catch {
      toast("Could not generate Word document");
    } finally {
      setExportingWord(false);
    }
  };

  return (
    <FormWorkspace
      formType="handover"
      title="Experience Letter"
      backHref="/work/deboarding"
      refNo={submittedRef}
      customPrint
      onDownloadWord={() => void handleDownloadWord()}
      wordLoading={exportingWord}
      onResetDraft={editId ? undefined : resetForm}
      onNewSubmission={resetForm}
      refreshTrigger={refresh}
    >
      {/* Screen Workspace (no preview) */}
      <form onSubmit={(e) => void handleSubmit(e)} className="no-print stack-lg">
        <div className="banner">
          <span>Download the Word document after filling this form and email it to the Studio Lead for review and signature.</span>
        </div>

        {revisionNote && (
          <div className="banner" style={{ borderColor: "var(--danger)", color: "var(--danger)" }}>
            <span><strong>Revision requested:</strong> {revisionNote}</span>
          </div>
        )}

        <div className="grid-2">
          <DatePicker label="Issue Date (Page 1)" value={issueDate} onChange={setIssueDate} />
          <DatePicker
            label="Work Experience Date (Page 2, optional)"
            value={detailIssueDate}
            onChange={setDetailIssueDate}
          />
          <div className="grid-2" style={{ gap: 12 }}>
            <Select
              label="Salutation"
              value={salutation}
              options={SALUTATION_OPTIONS}
              onChange={(val) => {
                const v = val as "Mr." | "Ms." | "Mx.";
                setSalutation(v);
                if (v === "Mr.") setPronouns("he");
                else if (v === "Ms.") setPronouns("she");
                else setPronouns("they");
              }}
            />
            <Select
              label="Pronouns"
              value={pronouns}
              options={PRONOUN_OPTIONS}
              onChange={(val) => setPronouns(val as PronounSet)}
            />
          </div>
          <label className="field">
            <span className="field-label">Employee Name</span>
            <input
              required
              className={`input-box ${nameTouched && !employeeName.trim() ? "error" : ""}`}
              value={employeeName}
              onChange={(e) => setEmployeeName(e.target.value)}
              onBlur={() => setNameTouched(true)}
              placeholder="Full name"
            />
            {nameTouched && !employeeName.trim() && (
              <span className="field-error">Enter the employee name.</span>
            )}
          </label>
          <label className="field">
            <span className="field-label">Designation</span>
            <input
              required
              className={`input-box ${designationTouched && !designation.trim() ? "error" : ""}`}
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              onBlur={() => setDesignationTouched(true)}
              placeholder="e.g. Architect"
            />
            {designationTouched && !designation.trim() && (
              <span className="field-error">Enter a designation.</span>
            )}
          </label>
          <MonthPicker
            label="Worked From"
            value={fromPeriod}
            onChange={setFromPeriod}
          />
          <MonthPicker
            label="Worked To"
            value={toPeriod}
            onChange={setToPeriod}
          />
        </div>

        <section className="stack-sm">
          <div className="section-head">
            <h2 className="section-label">Projects Worked On</h2>
            <button
              type="button"
              className="btn btn-hairline btn-sm"
              onClick={() => setProjects((prev) => [...prev, emptyProject()])}
            >
              <Plus size={13} strokeWidth={1.65} /> Add Project
            </button>
          </div>

          <div className="stack-md">
            {projects.map((proj, idx) => (
              <div
                key={proj.id}
                className="stack-sm"
                style={{ border: "1px solid var(--hairline)", padding: 14, background: "var(--surface)" }}
              >
                <div className="row" style={{ gap: 10, alignItems: "flex-end" }}>
                  <label className="field" style={{ flex: 1 }}>
                    <span className="field-label">Project {idx + 1} (Page 1 Title)</span>
                    <input
                      className="input-box"
                      value={proj.name}
                      onChange={(e) => updateProject(proj.id, { name: e.target.value })}
                      placeholder="e.g. Mall Residence, Gandhinagar"
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    aria-label="Remove project"
                    disabled={projects.length <= 1}
                    onClick={() => setProjects((prev) => prev.filter((x) => x.id !== proj.id))}
                  >
                    <Trash2 size={14} strokeWidth={1.65} />
                  </button>
                </div>

                <label className="field">
                  <span className="field-label">Page 2 Project Title (optional, if different)</span>
                  <input
                    className="input-box"
                    value={proj.page2Name || ""}
                    onChange={(e) => updateProject(proj.id, { page2Name: e.target.value })}
                    placeholder="Defaults to Page 1 title if left blank"
                  />
                </label>

                <div className="stack-xs">
                  {proj.bullets.map((bullet, bIdx) => (
                    <div key={bIdx} className="row" style={{ gap: 8, alignItems: "flex-start" }}>
                      <div style={{ flex: 1 }}>
                        <AutoGrowTextarea
                          rows={2}
                          value={bullet}
                          onChange={(val) => updateBullet(proj.id, bIdx, val)}
                          placeholder="Page 1 sub-point (e.g. Development of Faculty / Staff Housing)"
                        />
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        style={{ marginTop: 4 }}
                        aria-label="Remove sub-point"
                        onClick={() => removeBullet(proj.id, bIdx)}
                      >
                        <Trash2 size={13} strokeWidth={1.65} />
                      </button>
                    </div>
                  ))}
                  <div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => addBullet(proj.id)}
                    >
                      <Plus size={12} strokeWidth={1.65} /> Add Sub-point
                    </button>
                  </div>
                </div>

                <AutoGrowTextarea
                  label="Detailed Role & Contribution (Page 2+)"
                  rows={2}
                  value={proj.description}
                  onChange={(val) => updateProject(proj.id, { description: val })}
                  placeholder="Describe work carried out on this project for the detailed work experience pages..."
                />
              </div>
            ))}
          </div>
        </section>

        <div className="grid-2">
          <label className="field">
            <span className="field-label">Signatory Name</span>
            <StaffNameInput
              value={signatoryName}
              onChange={setSignatoryName}
              placeholder="Rajeev Kathpalia"
            />
          </label>
          <label className="field">
            <span className="field-label">Signatory Designation (optional)</span>
            <input
              className="input-box"
              value={signatoryTitle}
              onChange={(e) => setSignatoryTitle(e.target.value)}
              placeholder="e.g. Partner"
            />
          </label>
        </div>

        <div className="row" style={{ justifyContent: "flex-end" }}>
          <FloodButton type="submit" loading={submitting}>
            {submitting ? "Submitting..." : editId ? "Resubmit Request" : "Submit Experience Letter"}
          </FloodButton>
        </div>
      </form>
    </FormWorkspace>
  );
}
