"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  FileUp,
  Lock,
  Plus,
  Printer,
  Save,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { AccentButton, FloodButton } from "@/components/ui/Button";
import { DatePicker } from "@/components/ui/DatePicker";
import { DirectoryUser, EmployeePicker } from "@/components/ui/EmployeePicker";
import { Dropzone } from "@/components/ui/Inputs";
import { TimeWheelPicker } from "@/components/ui/TimeWheelPicker";
import { MomEditor } from "@/components/features/MomEditor";
import { playConfirmationTone } from "@/lib/audio";
import { formatDate, sanitizeRichHtml, statusBadgeClass, todayLocalIso } from "@/lib/format";
import { downloadBlankMomFormat, downloadMomDocx, extractPrintRows } from "@/lib/mom-docx";

type MomView = "hub" | "create" | "submit";

interface SavedMom {
  id: number;
  ref_no: string;
  title: string;
  project_name: string;
  status: string;
  submitted_at: string;
  payload: {
    venue?: string;
    meetingDate?: string;
    meetingTime?: string;
    externalFirm?: string;
    vssAttendees?: string[];
    externalAttendees?: string[];
    bodyHtml?: string;
  };
}

const DEFAULT_BODY = "<ul><li></li></ul>";
const MOM_DRAFT_KEY = "sangath_mom_draft_v1";

function safeFilename(dateIso: string, project: string): string {
  const slug = (project || "PROJECT").trim().replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "").toUpperCase();
  return `${dateIso || todayLocalIso()}_MOM_${slug || "PROJECT"}.docx`;
}

export default function MomPage() {
  const { user, openSignIn } = useAuth();
  const { toast } = useToast();
  const editorRef = useRef<HTMLDivElement | null>(null);

  const [view, setView] = useState<MomView>("hub");
  const [savedList, setSavedList] = useState<SavedMom[]>([]);

  // Create MOM state
  const [activeId, setActiveId] = useState<number | null>(null);
  const [activeRef, setActiveRef] = useState("");
  const [projectName, setProjectName] = useState("");
  const [venue, setVenue] = useState("SANGATH office");
  const [meetingDate, setMeetingDate] = useState(() => todayLocalIso());
  const [meetingTime, setMeetingTime] = useState("10:30");
  const [externalFirm, setExternalFirm] = useState("");
  const [vssAttendees, setVssAttendees] = useState<string[]>([]);
  const [pickerUser, setPickerUser] = useState<DirectoryUser | null>(null);
  const [externalAttendees, setExternalAttendees] = useState<string[]>([]);
  const [extInput, setExtInput] = useState("");
  const [bodyHtml, setBodyHtml] = useState(DEFAULT_BODY);
  const [saving, setSaving] = useState(false);
  const [savedState, setSavedState] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Submit MOM file state
  const [submitTitle, setSubmitTitle] = useState("");
  const [submitProject, setSubmitProject] = useState("");
  const [submitDate, setSubmitDate] = useState(() => todayLocalIso());
  const [submitFile, setSubmitFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submittedRef, setSubmittedRef] = useState("");

  const loadList = useCallback(async () => {
    if (!user) return;
    const res = await fetch("/api/forms?type=mom", { cache: "no-store" });
    if (res.ok) {
      const d = (await res.json()) as { submissions?: SavedMom[] };
      setSavedList(d.submissions || []);
    }
  }, [user]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const addVssAttendee = (u: DirectoryUser | null) => {
    if (!u) return;
    setVssAttendees((prev) => (prev.includes(u.name) ? prev : [...prev, u.name]));
    setPickerUser(null);
    setSavedState(false);
  };

  const addCustomVssAttendee = (raw: string) => {
    const names = raw
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return;
    setVssAttendees((prev) => {
      const next = [...prev];
      for (const n of names) {
        if (!next.includes(n)) next.push(n);
      }
      return next;
    });
    setPickerUser(null);
    setSavedState(false);
  };

  const addExtAttendee = () => {
    const names = extInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return;
    setExternalAttendees((prev) => {
      const next = [...prev];
      for (const n of names) {
        if (!next.includes(n)) next.push(n);
      }
      return next;
    });
    setExtInput("");
    setSavedState(false);
  };

  const startNew = () => {
    setActiveId(null);
    setActiveRef("");
    setSavedState(false);
    setSubmittedRef("");
    try {
      const raw = localStorage.getItem(MOM_DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw) as {
          projectName?: string;
          venue?: string;
          meetingDate?: string;
          meetingTime?: string;
          externalFirm?: string;
          vssAttendees?: string[];
          externalAttendees?: string[];
          bodyHtml?: string;
        };
        setProjectName(d.projectName || "");
        setVenue(d.venue || "SANGATH office");
        setMeetingDate(d.meetingDate || todayLocalIso());
        setMeetingTime(d.meetingTime || "10:30");
        setExternalFirm(d.externalFirm || "");
        setVssAttendees(Array.isArray(d.vssAttendees) ? d.vssAttendees : user?.name ? [user.name] : []);
        setExternalAttendees(Array.isArray(d.externalAttendees) ? d.externalAttendees : []);
        setBodyHtml(d.bodyHtml || DEFAULT_BODY);
        setView("create");
        toast("Draft restored");
        return;
      }
    } catch {}
    setProjectName("");
    setVenue("SANGATH office");
    setMeetingDate(todayLocalIso());
    setMeetingTime("10:30");
    setExternalFirm("");
    setVssAttendees(user?.name ? [user.name] : []);
    setExternalAttendees([]);
    setBodyHtml(DEFAULT_BODY);
    setView("create");
  };

  const handleSaveDraft = () => {
    try {
      localStorage.setItem(
        MOM_DRAFT_KEY,
        JSON.stringify({
          projectName,
          venue,
          meetingDate,
          meetingTime,
          externalFirm,
          vssAttendees,
          externalAttendees,
          bodyHtml,
        })
      );
      toast("Draft saved");
    } catch {
      toast("Could not save draft");
    }
  };

  const openSaved = (m: SavedMom) => {
    setActiveId(m.id);
    setActiveRef(m.ref_no);
    setProjectName(m.project_name || m.title || "");
    setVenue(m.payload?.venue || "SANGATH office");
    setMeetingDate(m.payload?.meetingDate || todayLocalIso());
    setMeetingTime(m.payload?.meetingTime || "10:30");
    setExternalFirm(m.payload?.externalFirm || "");
    setVssAttendees(Array.isArray(m.payload?.vssAttendees) ? m.payload.vssAttendees : []);
    setExternalAttendees(Array.isArray(m.payload?.externalAttendees) ? m.payload.externalAttendees : []);
    setBodyHtml(m.payload?.bodyHtml || DEFAULT_BODY);
    setSavedState(true);
    setSubmittedRef("");
    setView("create");
  };

  const dateTimeLabel = `${formatDate(meetingDate)}${meetingTime ? ` · ${meetingTime}` : ""}`;

  const handleSave = async (status: "submitted" | "under_review" = "submitted") => {
    if (!projectName.trim()) {
      toast("Enter project name before saving");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        venue,
        meetingDate,
        meetingTime,
        externalFirm,
        vssAttendees,
        externalAttendees,
        bodyHtml,
      };
      const title = `MOM — ${projectName.trim()}`;
      const res = await fetch(activeId ? `/api/forms/${activeId}` : "/api/forms", {
        method: activeId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          form_type: "mom",
          title,
          project_name: projectName.trim(),
          status,
          payload,
        }),
      });
      const data = (await res.json()) as { id?: number; ref_no?: string; error?: string };
      if (!res.ok) {
        toast(data.error || "Could not save MOM");
        return;
      }
      if (data.id) setActiveId(data.id);
      if (data.ref_no) setActiveRef(data.ref_no);
      setSavedState(true);
      try {
        localStorage.removeItem(MOM_DRAFT_KEY);
      } catch {}
      await loadList();
      window.dispatchEvent(new Event("sangath:refresh-notifs"));
      playConfirmationTone();
      toast(`Submitted ${data.ref_no || activeRef || "MOM"}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadWord = async () => {
    setExporting(true);
    try {
      await downloadMomDocx(
        {
          projectName,
          venue,
          dateTimeLabel,
          externalFirm: externalFirm || "CLIENT / EXTERNAL",
          vssAttendees,
          externalAttendees,
          bodyHtml,
        },
        safeFilename(meetingDate, projectName)
      );
      toast("Word file downloaded");
    } finally {
      setExporting(false);
    }
  };

  const handleBlankFormat = async () => {
    try {
      await downloadBlankMomFormat();
      toast("Blank MOM format downloaded");
    } catch {
      toast("Could not generate format");
    }
  };

  const handleSubmitFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitProject.trim() || !submitFile) {
      toast("Enter project name and attach MOM file");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append(
        "data",
        JSON.stringify({
          form_type: "mom",
          title: submitTitle.trim() || `MOM — ${submitProject.trim()}`,
          project_name: submitProject.trim(),
          payload: {
            venue: "",
            meetingDate: submitDate,
            externalFirm: "",
            vssAttendees: [],
            externalAttendees: [],
            bodyHtml: `<p>Uploaded MOM document: ${submitFile.name}</p>`,
          },
        })
      );
      fd.append("attachment_0", submitFile);
      const res = await fetch("/api/forms", { method: "POST", body: fd });
      const data = (await res.json()) as { ref_no?: string; error?: string };
      if (!res.ok) {
        toast(data.error || "Upload failed");
        return;
      }
      setSubmittedRef(data.ref_no || "");
      setSubmitTitle("");
      setSubmitProject("");
      setSubmitFile(null);
      await loadList();
      window.dispatchEvent(new Event("sangath:refresh-notifs"));
      playConfirmationTone();
      toast(`Submitted ${data.ref_no || "MOM"}`);
    } finally {
      setUploading(false);
    }
  };

  if (!user) {
    return (
      <div className="container page-section">
        <div className="no-print" style={{ marginBottom: 12 }}>
          <Link href="/formats" className="link-underline muted text-xs row" style={{ gap: 5, display: "inline-flex" }}>
            <ArrowLeft size={13} strokeWidth={1.65} /> Back
          </Link>
        </div>
        <div className="page-header">
          <h1 className="page-title">Minutes of Meeting</h1>
        </div>
        <div className="access-gate">
          <div className="row" style={{ marginBottom: 10 }}>
            <Lock size={18} strokeWidth={1.65} />
            <h2>Employee Access Required</h2>
          </div>
          <p className="secondary text-sm" style={{ marginBottom: 16 }}>
            Sign in with your studio account to create, download, or submit Minutes of Meeting.
          </p>
          <FloodButton size="sm" onClick={openSignIn}>Sign In</FloodButton>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-section">
      {/* Back link (to /formats from hub, or back to hub from Create/Submit) */}
      <div className="no-print" style={{ marginBottom: 12 }}>
        {view === "hub" ? (
          <Link href="/formats" className="link-underline muted text-xs row" style={{ gap: 5, display: "inline-flex" }}>
            <ArrowLeft size={13} strokeWidth={1.65} /> Back
          </Link>
        ) : (
          <button
            type="button"
            className="link-underline muted text-xs row"
            style={{ gap: 5, display: "inline-flex", background: "none", border: "none", cursor: "pointer" }}
            onClick={() => setView("hub")}
          >
            <ArrowLeft size={13} strokeWidth={1.65} /> Back
          </button>
        )}
      </div>

      <div className="page-header no-print">
        <h1 className="page-title">Minutes of Meeting</h1>
        {view === "create" && (
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-hairline btn-sm" disabled={exporting} onClick={() => void handleDownloadWord()}>
              <Download size={14} strokeWidth={1.65} /> {exporting ? "Exporting..." : "Word (.docx)"}
            </button>
            <button type="button" className="btn btn-hairline btn-sm" onClick={() => window.print()}>
              <Printer size={14} strokeWidth={1.65} /> PDF / Print
            </button>
          </div>
        )}
      </div>

      {/* HUB VIEW — 3 Cards: Download Format, Create MOM, Submit MOM */}
      {view === "hub" && (
        <div className="stack-lg tab-panel-enter">
          <div className="grid-3">
            <button
              type="button"
              onClick={() => void handleBlankFormat()}
              className="card card-interactive form-hub-card"
              style={{ textAlign: "left", cursor: "pointer" }}
            >
              <h2 style={{ fontSize: "1.4rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.2 }}>
                Download Format
              </h2>
              <div className="row-between" style={{ width: "100%" }}>
                <span className="tabular muted text-xs">Blank .docx Template</span>
                <Download size={16} strokeWidth={1.65} className="form-hub-arrow" />
              </div>
            </button>

            <button
              type="button"
              onClick={startNew}
              className="card card-interactive form-hub-card"
              style={{ textAlign: "left", cursor: "pointer" }}
            >
              <h2 style={{ fontSize: "1.4rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.2 }}>
                Create MOM
              </h2>
              <div className="row-between" style={{ width: "100%" }}>
                <span className="tabular muted text-xs">Write &amp; Export</span>
                <ArrowDown size={16} strokeWidth={1.65} className="form-hub-arrow" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setSubmittedRef("");
                setView("submit");
              }}
              className="card card-interactive form-hub-card"
              style={{ textAlign: "left", cursor: "pointer" }}
            >
              <h2 style={{ fontSize: "1.4rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.2 }}>
                Submit MOM
              </h2>
              <div className="row-between" style={{ width: "100%" }}>
                <span className="tabular muted text-xs">Upload .docx / .pdf</span>
                <FileUp size={16} strokeWidth={1.65} className="form-hub-arrow" />
              </div>
            </button>
          </div>

          {savedList.length > 0 && (
            <section className="stack-sm">
              <div className="section-label">Saved MOMs ({savedList.length})</div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Ref</th>
                      <th>Project</th>
                      <th>Title</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {savedList.map((m) => (
                      <tr key={m.id} onClick={() => openSaved(m)} style={{ cursor: "pointer" }}>
                        <td>{m.ref_no}</td>
                        <td className="cell-sans">{m.project_name || "—"}</td>
                        <td className="cell-sans" style={{ fontWeight: 500 }}>{m.title}</td>
                        <td><span className={statusBadgeClass(m.status)}>{m.status.replace("_", " ")}</span></td>
                        <td className="muted">{formatDate(m.payload?.meetingDate || m.submitted_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* CREATE MOM VIEW — Metadata + Employee Picker + Notepad Editor Front & Center */}
      {view === "create" && (
        <div className="stack-lg no-print tab-panel-enter">
          <div className="card stack-md" style={{ padding: 24 }}>
            <div className="grid-2">
              <label className="field">
                <span className="field-label">Project Name</span>
                <input
                  required
                  className="input-box"
                  value={projectName}
                  onChange={(e) => {
                    setProjectName(e.target.value);
                    setSavedState(false);
                  }}
                  placeholder="e.g. Ikshana Club House"
                />
              </label>
              <label className="field">
                <span className="field-label">Venue</span>
                <input
                  className="input-box"
                  value={venue}
                  onChange={(e) => {
                    setVenue(e.target.value);
                    setSavedState(false);
                  }}
                  placeholder="SANGATH office"
                />
              </label>
            </div>

            <div className="grid-3">
              <DatePicker
                label="Date"
                value={meetingDate}
                onChange={(v) => {
                  setMeetingDate(v);
                  setSavedState(false);
                }}
              />
              <TimeWheelPicker
                label="Time"
                value={meetingTime}
                onChange={(v) => {
                  setMeetingTime(v);
                  setSavedState(false);
                }}
              />
              <label className="field">
                <span className="field-label">Client / External Firm</span>
                <input
                  className="input-box"
                  value={externalFirm}
                  onChange={(e) => {
                    setExternalFirm(e.target.value);
                    setSavedState(false);
                  }}
                  placeholder="e.g. SRET"
                />
              </label>
            </div>

            {/* Attendees (Searchable Employee DB + External Names) */}
            <div className="grid-2" style={{ alignItems: "start" }}>
              <div className="stack-sm">
                <EmployeePicker
                  label="VSS LLP Attendees"
                  value={pickerUser}
                  onChange={addVssAttendee}
                  allowCustom
                  onAddCustom={addCustomVssAttendee}
                  placeholder="Search colleague or type name + Enter..."
                />
                {vssAttendees.length > 0 && (
                  <div className="row" style={{ gap: 6 }}>
                    {vssAttendees.map((name) => (
                      <span
                        key={name}
                        className="badge"
                        style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 8px" }}
                      >
                        <span>{name}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setVssAttendees((prev) => prev.filter((x) => x !== name));
                            setSavedState(false);
                          }}
                          aria-label={`Remove ${name}`}
                          style={{ background: "none", border: "none", cursor: "pointer", display: "inline-flex", padding: 0 }}
                        >
                          <X size={11} strokeWidth={1.8} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="stack-sm">
                <label className="field">
                  <span className="field-label">{externalFirm || "External"} Attendees</span>
                  <div className="row" style={{ flexWrap: "nowrap", gap: 6 }}>
                    <input
                      className="input-box"
                      value={extInput}
                      onChange={(e) => setExtInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addExtAttendee();
                        }
                      }}
                      placeholder="Type name and press Enter..."
                    />
                    <button type="button" className="btn btn-hairline btn-sm" style={{ height: 38 }} onClick={addExtAttendee}>
                      <Plus size={14} strokeWidth={1.65} /> Add
                    </button>
                  </div>
                </label>
                {externalAttendees.length > 0 && (
                  <div className="row" style={{ gap: 6 }}>
                    {externalAttendees.map((name) => (
                      <span
                        key={name}
                        className="badge"
                        style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 8px" }}
                      >
                        <span>{name}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setExternalAttendees((prev) => prev.filter((x) => x !== name));
                            setSavedState(false);
                          }}
                          aria-label={`Remove ${name}`}
                          style={{ background: "none", border: "none", cursor: "pointer", display: "inline-flex", padding: 0 }}
                        >
                          <X size={11} strokeWidth={1.8} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Front & Center Notepad Editor */}
          <MomEditor
            editorRef={editorRef}
            initialHtml={bodyHtml}
            onChange={(html) => {
              setBodyHtml(html);
              setSavedState(false);
            }}
          />

          {/* Action Bar: Save as Draft -> Download Word / Download PDF / Submit */}
          <div className="row-between">
            <span className="tabular muted text-xs">
              {activeRef ? `${activeRef}${savedState ? " · Submitted" : " · Unsaved changes"}` : "Draft"}
            </span>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn btn-hairline btn-sm" onClick={handleSaveDraft}>
                <Save size={14} strokeWidth={1.65} /> Save as Draft
              </button>
              <button
                type="button"
                className="btn btn-hairline btn-sm"
                onClick={() => void handleDownloadWord()}
                disabled={exporting}
              >
                <Download size={14} strokeWidth={1.65} /> Download Word
              </button>
              <button type="button" className="btn btn-hairline btn-sm" onClick={() => window.print()}>
                <Printer size={14} strokeWidth={1.65} /> Download PDF
              </button>
              <AccentButton size="sm" loading={saving} onClick={() => void handleSave("submitted")}>
                {savedState ? "Submitted" : "Submit"}
              </AccentButton>
            </div>
          </div>
        </div>
      )}

      {/* SUBMIT MOM VIEW — Upload Finished .docx / .pdf */}
      {view === "submit" && (
        <div className="tab-panel-enter" style={{ maxWidth: 760, margin: "0 auto" }}>
          {submittedRef ? (
            <div className="card stack-md" style={{ borderColor: "var(--success)", padding: 28 }}>
              <div className="row">
                <CheckCircle2 size={20} strokeWidth={1.65} style={{ color: "var(--success)" }} />
                <div>
                  <h2 style={{ fontSize: "1.1rem", fontWeight: 500 }}>Submitted as {submittedRef}</h2>
                </div>
              </div>
              <div className="row">
                <button type="button" className="btn btn-ink btn-sm" onClick={() => setView("hub")}>
                  Back to MOM
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmitFile(e)} className="card stack-md" style={{ padding: 24 }}>
              <div className="grid-3">
                <label className="field">
                  <span className="field-label">Project Name</span>
                  <input
                    required
                    className="input-box"
                    value={submitProject}
                    onChange={(e) => setSubmitProject(e.target.value)}
                    placeholder="Project name"
                  />
                </label>
                <label className="field">
                  <span className="field-label">Document Title (optional)</span>
                  <input
                    className="input-box"
                    value={submitTitle}
                    onChange={(e) => setSubmitTitle(e.target.value)}
                    placeholder="e.g. Client Coordination MOM"
                  />
                </label>
                <DatePicker label="Date" value={submitDate} onChange={setSubmitDate} />
              </div>
              <Dropzone
                accept=".docx,.pdf,.doc"
                label={submitFile ? `Selected: ${submitFile.name}` : "Drop MOM file (.docx or .pdf)"}
                hint="Logged for Admin review"
                onFiles={(list) => setSubmitFile(list[0] || null)}
              />
              <div className="row" style={{ justifyContent: "flex-end" }}>
                <FloodButton type="submit" loading={uploading}>
                  <FileText size={14} strokeWidth={1.65} /> {uploading ? "Submitting..." : "Submit MOM"}
                </FloodButton>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Exact Official VSS Multi-Page Print Sheet (Repeating Closed Double Red Border + Sun Logo Header + Fixed Footer) */}
      <div className="print-only">
        <div className="vss-print-frame" aria-hidden="true">
          <div className="vss-print-frame-inner">
            <img src="/brand/sangath-sun-red.png" alt="VSS" className="vss-print-logo" />
            <div className="vss-print-frame-footer">VASTUSHILPA SANGATH LLP</div>
          </div>
        </div>
        <table className="vss-print-table">
          <thead>
            <tr>
              <td>
                <div className="vss-print-header-space" />
              </td>
            </tr>
          </thead>
          <tfoot>
            <tr>
              <td>
                <div className="vss-print-footer-space" />
              </td>
            </tr>
          </tfoot>
          <tbody>
            <tr>
              <td>
                <div style={{ textAlign: "center", marginBottom: 20 }}>
                  <div className="vss-sheet-title" style={{ fontSize: "12pt", fontWeight: 400, color: "#231f20", letterSpacing: "0.01em" }}>
                    MINUTES OF MEETING
                  </div>
                  <div style={{ marginTop: 8, fontSize: "10pt", color: "#231f20" }}>
                    Project : {projectName}
                  </div>
                </div>

                <table className="vss-red-table" style={{ marginTop: 14, fontSize: "10pt", color: "#231f20" }}>
                  <tbody>
                    <tr>
                      <td style={{ width: "25.7%", borderColor: "#a8424d", padding: "5px 6px" }}>Venue :</td>
                      <td style={{ width: "74.3%", borderColor: "#a8424d", padding: "5px 6px" }}>{venue}</td>
                    </tr>
                    <tr>
                      <td style={{ borderColor: "#a8424d", padding: "5px 6px" }}>Date &amp; Time :</td>
                      <td style={{ borderColor: "#a8424d", padding: "5px 6px" }}>{dateTimeLabel}</td>
                    </tr>
                  </tbody>
                </table>

                <div style={{ marginTop: 16, marginBottom: 8, fontSize: "10pt", color: "#231f20" }}>
                  ATTENDEES
                </div>

                <table className="vss-red-table" style={{ fontSize: "10pt", color: "#231f20" }}>
                  <thead>
                    <tr>
                      <th style={{ width: "50%", fontWeight: 400, fontSize: "10pt", textTransform: "none", borderColor: "#a8424d", padding: "5px 6px" }}>VSS LLP</th>
                      <th style={{ width: "50%", fontWeight: 400, fontSize: "10pt", textTransform: "none", borderColor: "#a8424d", padding: "5px 6px" }}>
                        {externalFirm || "CLIENT / EXTERNAL"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ verticalAlign: "top", padding: "6px 8px", borderColor: "#a8424d", minHeight: 80 }}>
                        {vssAttendees.map((name) => (
                          <div key={name} style={{ marginBottom: 4 }}>{name}</div>
                        ))}
                      </td>
                      <td style={{ verticalAlign: "top", padding: "6px 8px", borderColor: "#a8424d", minHeight: 80 }}>
                        {externalAttendees.map((name) => (
                          <div key={name} style={{ marginBottom: 4 }}>{name}</div>
                        ))}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div style={{ marginTop: 18, marginBottom: 10, fontSize: "10pt", color: "#231f20" }}>
                  MINUTES OF MEETING
                </div>
              </td>
            </tr>
            {extractPrintRows(bodyHtml).map((item, idx) => (
              <tr key={idx}>
                <td>
                  {item.kind === "bullet" ? (
                    <div
                      className="print-bullet-row"
                      style={{ paddingLeft: 18 + (item.level || 0) * 16 }}
                    >
                      <span className="print-bullet-dot">•</span>
                      <span dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(item.html) }} />
                    </div>
                  ) : item.kind === "numbered" ? (
                    <div
                      className="print-bullet-row"
                      style={{ paddingLeft: 18 + (item.level || 0) * 16 }}
                    >
                      <span className="print-bullet-dot">{item.index}.</span>
                      <span dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(item.html) }} />
                    </div>
                  ) : item.kind === "heading" ? (
                    <div
                      className="print-heading-row"
                      style={{
                        fontSize: item.tag === "h1" ? "13pt" : item.tag === "h2" ? "11.5pt" : "10.5pt",
                        fontWeight: 600,
                      }}
                      dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(item.html) }}
                    />
                  ) : (
                    <div
                      className="print-para-row"
                      dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(item.html) }}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
