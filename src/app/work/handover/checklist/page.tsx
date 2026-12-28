"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { FormWorkspace } from "@/components/features/FormWorkspace";
import { FloodButton } from "@/components/ui/Button";
import { DatePicker } from "@/components/ui/DatePicker";
import { Select } from "@/components/ui/Inputs";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { playConfirmationTone } from "@/lib/audio";
import { downloadHandoverChecklistDocx } from "@/lib/deboarding-docx";
import {
  CHECKLIST_ITEMS,
  CHECKLIST_SECTIONS,
  createDefaultFileRows,
  createDefaultSignoffs,
  createEmptyEntry,
  createEmptyProjectRow,
  STATUS_OPTIONS,
  type ChecklistStatus,
  type FileHandoverRow,
  type HandoverChecklistEntry,
  type ProjectStatusRow,
  type SignoffRow,
} from "@/lib/deboarding";
import { todayLocalIso } from "@/lib/format";

const DRAFT_KEY = "sangath_draft_deboard_checklist_v1";

const STATUS_SELECT_OPTIONS = [
  { value: "", label: "—" },
  ...STATUS_OPTIONS.filter(Boolean).map((st) => ({ value: st, label: st })),
];

interface EmployeeDetails {
  employeeName: string;
  employeeId: string;
  department: string;
  designation: string;
  studioLead: string;
  successor: string;
  dateOfJoining: string;
  dateOfResignation: string;
  lastWorkingDay: string;
  handoverDate: string;
  personalEmail: string;
  personalMobile: string;
  overallStatus: ChecklistStatus;
}

function makeRowId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function emptyDetails(name = "", designation = ""): EmployeeDetails {
  return {
    employeeName: name,
    employeeId: "",
    department: "",
    designation,
    studioLead: "",
    successor: "",
    dateOfJoining: "",
    dateOfResignation: "",
    lastWorkingDay: "",
    handoverDate: todayLocalIso(),
    personalEmail: "",
    personalMobile: "",
    overallStatus: "",
  };
}

function initialEntries(): Record<string, HandoverChecklistEntry> {
  const map: Record<string, HandoverChecklistEntry> = {};
  for (const item of CHECKLIST_ITEMS) {
    map[item.id] = createEmptyEntry();
  }
  return map;
}

export default function HandoverChecklistPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [details, setDetails] = useState<EmployeeDetails>(() => emptyDetails());
  const [entries, setEntries] = useState<Record<string, HandoverChecklistEntry>>(initialEntries);
  const [fileRows, setFileRows] = useState<FileHandoverRow[]>(createDefaultFileRows);
  const [projectRows, setProjectRows] = useState<ProjectStatusRow[]>(() => [
    createEmptyProjectRow("ps-1"),
    createEmptyProjectRow("ps-2"),
  ]);
  const [signoffs, setSignoffs] = useState<SignoffRow[]>(createDefaultSignoffs);

  const [submitting, setSubmitting] = useState(false);
  const [exportingWord, setExportingWord] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | undefined>();
  const [editId, setEditId] = useState<string | null>(null);
  const [revisionNote, setRevisionNote] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [loadedDraft, setLoadedDraft] = useState(false);

  // Pre-fill leaving employee name & designation when signed in (only if blank)
  useEffect(() => {
    if (!user || editId) return;
    setDetails((prev) => ({
      ...prev,
      employeeName: prev.employeeName || user.name || "",
      designation: prev.designation || user.designation || "",
    }));
  }, [user, editId]);

  // Load ?edit=<id> or local draft
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("edit");
    if (!id) {
      try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (raw) {
          const d = JSON.parse(raw) as {
            details?: Partial<EmployeeDetails>;
            entries?: Record<string, HandoverChecklistEntry>;
            fileRows?: FileHandoverRow[];
            projectRows?: ProjectStatusRow[];
            signoffs?: SignoffRow[];
          };
          if (d.details) setDetails((prev) => ({ ...prev, ...d.details }));
          if (d.entries) setEntries({ ...initialEntries(), ...d.entries });
          if (Array.isArray(d.fileRows) && d.fileRows.length > 0) setFileRows(d.fileRows);
          if (Array.isArray(d.projectRows) && d.projectRows.length > 0) setProjectRows(d.projectRows);
          if (Array.isArray(d.signoffs) && d.signoffs.length > 0) setSignoffs(d.signoffs);
        }
      } catch {}
      setLoadedDraft(true);
      return;
    }

    setEditId(id);
    fetch(`/api/forms/${id}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { submission?: { revision_note: string; payload?: Record<string, unknown> } } | null) => {
        if (!d?.submission) return;
        setRevisionNote(d.submission.revision_note || "");
        const p = d.submission.payload || {};
        if (p.details && typeof p.details === "object") {
          setDetails((prev) => ({ ...prev, ...(p.details as Partial<EmployeeDetails>) }));
        }
        if (p.entries && typeof p.entries === "object") {
          setEntries({ ...initialEntries(), ...(p.entries as Record<string, HandoverChecklistEntry>) });
        }
        if (Array.isArray(p.fileRows) && p.fileRows.length > 0) {
          setFileRows(p.fileRows as FileHandoverRow[]);
        }
        if (Array.isArray(p.projectRows) && p.projectRows.length > 0) {
          setProjectRows(p.projectRows as ProjectStatusRow[]);
        }
        if (Array.isArray(p.signoffs) && p.signoffs.length > 0) {
          setSignoffs(p.signoffs as SignoffRow[]);
        }
      })
      .catch(() => {})
      .finally(() => setLoadedDraft(true));
  }, []);

  // Auto-save draft
  useEffect(() => {
    if (!loadedDraft || editId || submittedRef) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ details, entries, fileRows, projectRows, signoffs }));
    } catch {}
  }, [details, entries, fileRows, projectRows, signoffs, editId, submittedRef, loadedDraft]);

  const closedCount = useMemo(
    () =>
      CHECKLIST_ITEMS.reduce((acc, item) => {
        const st = entries[item.id]?.status;
        return st === "Done" || st === "N/A" ? acc + 1 : acc;
      }, 0),
    [entries]
  );

  const updateDetail = <K extends keyof EmployeeDetails>(key: K, value: EmployeeDetails[K]) => {
    setDetails((prev) => ({ ...prev, [key]: value }));
  };

  const updateEntry = (id: string, patch: Partial<HandoverChecklistEntry>) => {
    setEntries((prev) => ({
      ...prev,
      [id]: { ...(prev[id] || createEmptyEntry()), ...patch },
    }));
  };

  const updateFileRow = (id: string, patch: Partial<FileHandoverRow>) => {
    setFileRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const updateProjectRow = (id: string, patch: Partial<ProjectStatusRow>) => {
    setProjectRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const updateSignoff = (index: number, patch: Partial<SignoffRow>) => {
    setSignoffs((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  };

  const resetForm = () => {
    setDetails(emptyDetails(user?.name || "", user?.designation || ""));
    setEntries(initialEntries());
    setFileRows(createDefaultFileRows());
    setProjectRows([createEmptyProjectRow(makeRowId("ps")), createEmptyProjectRow(makeRowId("ps"))]);
    setSignoffs(createDefaultSignoffs());
    setSubmittedRef(undefined);
    setEditId(null);
    setRevisionNote("");
    setNameTouched(false);
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {}
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.employeeName.trim()) {
      toast("Enter the leaving employee name");
      return;
    }
    setSubmitting(true);
    try {
      const filledProjects = projectRows
        .map((p) => p.projectName.trim())
        .filter(Boolean)
        .join(", ");
      const title = `Handover Checklist — ${details.employeeName.trim()}`;
      const res = await fetch(editId ? `/api/forms/${editId}` : "/api/forms", {
        method: editId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          form_type: "handover",
          title,
          project_name: filledProjects.slice(0, 140),
          payload: {
            deboardingKind: "checklist",
            details,
            closedCount,
            totalItems: CHECKLIST_ITEMS.length,
            entries,
            fileRows,
            projectRows,
            signoffs,
          },
        }),
      });
      const data = (await res.json()) as { error?: string; ref_no?: string; submission?: { ref_no: string } };
      if (!res.ok) {
        toast(data.error || "Could not submit handover checklist");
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
      if (window.location.search) window.history.replaceState(null, "", "/work/handover/checklist");
      playConfirmationTone();
      toast(editId ? `Resubmitted ${ref || ""}`.trim() : `Submitted ${ref || ""}`.trim());
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadWord = async () => {
    setExportingWord(true);
    try {
      await downloadHandoverChecklistDocx({
        details,
        closedCount,
        entries,
        fileRows,
        projectRows,
        signoffs,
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
      title="Handover Checklist"
      backHref="/work/handover"
      refNo={submittedRef}
      customPrint
      onDownloadWord={() => void handleDownloadWord()}
      wordLoading={exportingWord}
      onResetDraft={editId ? undefined : resetForm}
      onNewSubmission={resetForm}
      refreshTrigger={refresh}
    >
      {/* Screen Workspace */}
      <form onSubmit={(e) => void handleSubmit(e)} className="stack-lg no-print">
        {revisionNote && (
          <div className="banner" style={{ borderColor: "var(--danger)", color: "var(--danger)" }}>
            <span><strong>Revision requested:</strong> {revisionNote}</span>
          </div>
        )}

        {/* Employee Details Grid */}
        <section className="stack-md">
          <div className="section-head">
            <h2 className="section-label">Employee Details</h2>
            <span className="tabular text-sm secondary">
              {closedCount} of {CHECKLIST_ITEMS.length} items closed
            </span>
          </div>

          <div className="grid-2">
            <label className="field">
              <span className="field-label">Leaving Employee Name</span>
              <input
                required
                className={`input-box ${nameTouched && !details.employeeName.trim() ? "error" : ""}`}
                value={details.employeeName}
                onChange={(e) => updateDetail("employeeName", e.target.value)}
                onBlur={() => setNameTouched(true)}
                placeholder="Full name"
              />
              {nameTouched && !details.employeeName.trim() && (
                <span className="field-error">Enter the leaving employee name.</span>
              )}
            </label>
            <label className="field">
              <span className="field-label">Employee ID</span>
              <input
                className="input-box"
                value={details.employeeId}
                onChange={(e) => updateDetail("employeeId", e.target.value)}
                placeholder="e.g. VSS-042"
              />
            </label>
            <label className="field">
              <span className="field-label">Department</span>
              <input
                className="input-box"
                value={details.department}
                onChange={(e) => updateDetail("department", e.target.value)}
                placeholder="e.g. Architecture / BIM"
              />
            </label>
            <label className="field">
              <span className="field-label">Designation</span>
              <input
                className="input-box"
                value={details.designation}
                onChange={(e) => updateDetail("designation", e.target.value)}
                placeholder="e.g. Architect"
              />
            </label>
            <label className="field">
              <span className="field-label">Studio Lead Name</span>
              <input
                className="input-box"
                value={details.studioLead}
                onChange={(e) => updateDetail("studioLead", e.target.value)}
                placeholder="Studio / team lead"
              />
            </label>
            <label className="field">
              <span className="field-label">Handover To (Successor)</span>
              <input
                className="input-box"
                value={details.successor}
                onChange={(e) => updateDetail("successor", e.target.value)}
                placeholder="Colleague taking over"
              />
            </label>
            <DatePicker
              label="Date of Joining"
              value={details.dateOfJoining}
              onChange={(v) => updateDetail("dateOfJoining", v)}
            />
            <DatePicker
              label="Date of Resignation"
              value={details.dateOfResignation}
              onChange={(v) => updateDetail("dateOfResignation", v)}
            />
            <DatePicker
              label="Last Working Day"
              value={details.lastWorkingDay}
              onChange={(v) => updateDetail("lastWorkingDay", v)}
            />
            <DatePicker
              label="Handover Date"
              value={details.handoverDate}
              onChange={(v) => updateDetail("handoverDate", v)}
            />
            <label className="field">
              <span className="field-label">Personal Email</span>
              <input
                type="email"
                className="input-box"
                value={details.personalEmail}
                onChange={(e) => updateDetail("personalEmail", e.target.value)}
                placeholder="Personal contact email"
              />
            </label>
            <label className="field">
              <span className="field-label">Personal Mobile</span>
              <input
                className="input-box"
                value={details.personalMobile}
                onChange={(e) => updateDetail("personalMobile", e.target.value)}
                placeholder="+91 ..."
              />
            </label>
            <Select
              label="Overall Status"
              value={details.overallStatus}
              placeholder="Select status..."
              onChange={(v) => updateDetail("overallStatus", v as ChecklistStatus)}
              options={STATUS_SELECT_OPTIONS.filter((o) => o.value !== "")}
            />
          </div>
        </section>

        {/* Section 1: 39-Item Handover Checklist */}
        <div className="stack-lg">
            {CHECKLIST_SECTIONS.map((section) => {
              const items = CHECKLIST_ITEMS.filter((i) => i.section === section);
              return (
                <section key={section} className="stack-sm">
                  <div className="section-head">
                    <h3 className="section-label">{section}</h3>
                  </div>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th style={{ width: 58 }}>ID</th>
                          <th style={{ minWidth: 240 }}>Category / Task Description</th>
                          <th style={{ minWidth: 125 }}>Recipient</th>
                          <th style={{ minWidth: 155 }}>Target Date</th>
                          <th style={{ minWidth: 132 }}>Status</th>
                          <th style={{ minWidth: 120 }}>Verified By</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item) => {
                          const row = entries[item.id] || createEmptyEntry();
                          return (
                            <tr key={item.id}>
                              <td className="tabular" style={{ verticalAlign: "top", fontWeight: 500 }}>
                                {item.id}
                              </td>
                              <td className="cell-sans" style={{ verticalAlign: "top" }}>
                                <div style={{ marginBottom: 8 }}>{item.description}</div>
                                <div className="grid-2" style={{ gap: 8 }}>
                                  <input
                                    className="input-box"
                                    style={{ height: 32, fontSize: "0.78rem" }}
                                    value={row.path}
                                    onChange={(e) => updateEntry(item.id, { path: e.target.value })}
                                    placeholder="Documents path / link"
                                  />
                                  <input
                                    className="input-box"
                                    style={{ height: 32, fontSize: "0.78rem" }}
                                    value={row.remarks}
                                    onChange={(e) => updateEntry(item.id, { remarks: e.target.value })}
                                    placeholder="Remarks"
                                  />
                                </div>
                              </td>
                              <td style={{ verticalAlign: "top" }}>
                                <input
                                  className="input-box"
                                  style={{ height: 34, fontSize: "0.8rem" }}
                                  value={row.recipient}
                                  onChange={(e) => updateEntry(item.id, { recipient: e.target.value })}
                                  placeholder="Name"
                                />
                              </td>
                              <td style={{ verticalAlign: "top" }}>
                                <DatePicker
                                  value={row.targetDate}
                                  onChange={(v) => updateEntry(item.id, { targetDate: v })}
                                />
                              </td>
                              <td style={{ verticalAlign: "top" }}>
                                <Select
                                  value={row.status}
                                  placeholder="—"
                                  onChange={(v) => updateEntry(item.id, { status: v as ChecklistStatus })}
                                  options={STATUS_SELECT_OPTIONS}
                                />
                              </td>
                              <td style={{ verticalAlign: "top" }}>
                                <input
                                  className="input-box"
                                  style={{ height: 34, fontSize: "0.8rem" }}
                                  value={row.verifiedBy}
                                  onChange={(e) => updateEntry(item.id, { verifiedBy: e.target.value })}
                                  placeholder="Manager"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })}

            {/* Sign-off Confirmation Table */}
            <section className="stack-sm">
              <div className="section-head">
                <h3 className="section-label">Confirmation & Sign-off</h3>
              </div>
              <p className="secondary text-sm">
                I confirm that the work, files, access and property listed above have been handed over. N/A means not applicable.
              </p>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: 200 }}>Role</th>
                      <th>Name</th>
                      <th>Signature / Initials</th>
                      <th style={{ width: 170 }}>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {signoffs.map((row, idx) => (
                      <tr key={row.role}>
                        <td className="cell-sans" style={{ fontWeight: 500 }}>{row.role}</td>
                        <td>
                          <input
                            className="input-box"
                            style={{ height: 34, fontSize: "0.82rem" }}
                            value={row.name}
                            onChange={(e) => updateSignoff(idx, { name: e.target.value })}
                            placeholder="Full name"
                          />
                        </td>
                        <td>
                          <input
                            className="input-box"
                            style={{ height: 34, fontSize: "0.82rem" }}
                            value={row.signature}
                            onChange={(e) => updateSignoff(idx, { signature: e.target.value })}
                            placeholder="Typed signature or blank for print"
                          />
                        </td>
                        <td>
                          <DatePicker
                            value={row.date}
                            onChange={(v) => updateSignoff(idx, { date: v })}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
        </div>

        {/* Section 2: File Handover */}
        <section className="stack-sm">
            <div className="section-head">
              <h3 className="section-label">File Handover</h3>
              <button
                type="button"
                className="btn btn-hairline btn-sm"
                onClick={() =>
                  setFileRows((prev) => [
                    ...prev,
                    {
                      id: makeRowId("fh"),
                      project: "",
                      fileType: "",
                      fileName: "",
                      recipient: "",
                      status: "",
                      verifiedBy: "",
                      path: "",
                    },
                  ])
                }
              >
                <Plus size={13} strokeWidth={1.65} /> Add Row
              </button>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ minWidth: 160 }}>Project / Misc.</th>
                    <th style={{ minWidth: 160 }}>File Type</th>
                    <th style={{ minWidth: 160 }}>File Name</th>
                    <th style={{ minWidth: 130 }}>Recipient</th>
                    <th style={{ minWidth: 132 }}>Status</th>
                    <th style={{ minWidth: 120 }}>Verified By</th>
                    <th style={{ minWidth: 180 }}>Documents Path / Link</th>
                    <th style={{ width: 42 }} />
                  </tr>
                </thead>
                <tbody>
                  {fileRows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <input
                          className="input-box"
                          style={{ height: 34, fontSize: "0.8rem" }}
                          value={row.project}
                          onChange={(e) => updateFileRow(row.id, { project: e.target.value })}
                          placeholder="Project name"
                        />
                      </td>
                      <td>
                        <input
                          className="input-box"
                          style={{ height: 34, fontSize: "0.8rem" }}
                          value={row.fileType}
                          onChange={(e) => updateFileRow(row.id, { fileType: e.target.value })}
                          placeholder="e.g. PLN file"
                        />
                      </td>
                      <td>
                        <input
                          className="input-box"
                          style={{ height: 34, fontSize: "0.8rem" }}
                          value={row.fileName}
                          onChange={(e) => updateFileRow(row.id, { fileName: e.target.value })}
                          placeholder="Filename"
                        />
                      </td>
                      <td>
                        <input
                          className="input-box"
                          style={{ height: 34, fontSize: "0.8rem" }}
                          value={row.recipient}
                          onChange={(e) => updateFileRow(row.id, { recipient: e.target.value })}
                          placeholder="Name"
                        />
                      </td>
                      <td>
                        <Select
                          value={row.status}
                          placeholder="—"
                          onChange={(v) => updateFileRow(row.id, { status: v as ChecklistStatus })}
                          options={STATUS_SELECT_OPTIONS}
                        />
                      </td>
                      <td>
                        <input
                          className="input-box"
                          style={{ height: 34, fontSize: "0.8rem" }}
                          value={row.verifiedBy}
                          onChange={(e) => updateFileRow(row.id, { verifiedBy: e.target.value })}
                          placeholder="Manager"
                        />
                      </td>
                      <td>
                        <input
                          className="input-box"
                          style={{ height: 34, fontSize: "0.8rem" }}
                          value={row.path}
                          onChange={(e) => updateFileRow(row.id, { path: e.target.value })}
                          placeholder="Server path / URL"
                        />
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          aria-label="Remove row"
                          disabled={fileRows.length <= 1}
                          onClick={() => setFileRows((prev) => prev.filter((r) => r.id !== row.id))}
                        >
                          <Trash2 size={13} strokeWidth={1.65} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

        {/* Section 3: Project Status */}
        <section className="stack-sm">
            <div className="section-head">
              <h3 className="section-label">Project Status</h3>
              <button
                type="button"
                className="btn btn-hairline btn-sm"
                onClick={() => setProjectRows((prev) => [...prev, createEmptyProjectRow(makeRowId("ps"))])}
              >
                <Plus size={13} strokeWidth={1.65} /> Add Project
              </button>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ minWidth: 150 }}>Project Name</th>
                    <th style={{ minWidth: 130 }}>Client</th>
                    <th style={{ minWidth: 120 }}>Current Stage</th>
                    <th style={{ minWidth: 190 }}>Next Milestone / Pending Work</th>
                    <th style={{ minWidth: 155 }}>Due Date</th>
                    <th style={{ minWidth: 180 }}>Key Contacts</th>
                    <th style={{ minWidth: 130 }}>Taken Over By</th>
                    <th style={{ width: 42 }} />
                  </tr>
                </thead>
                <tbody>
                  {projectRows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <input
                          className="input-box"
                          style={{ height: 34, fontSize: "0.8rem" }}
                          value={row.projectName}
                          onChange={(e) => updateProjectRow(row.id, { projectName: e.target.value })}
                          placeholder="Project"
                        />
                      </td>
                      <td>
                        <input
                          className="input-box"
                          style={{ height: 34, fontSize: "0.8rem" }}
                          value={row.client}
                          onChange={(e) => updateProjectRow(row.id, { client: e.target.value })}
                          placeholder="Client"
                        />
                      </td>
                      <td>
                        <input
                          className="input-box"
                          style={{ height: 34, fontSize: "0.8rem" }}
                          value={row.currentStage}
                          onChange={(e) => updateProjectRow(row.id, { currentStage: e.target.value })}
                          placeholder="Concept / GFC"
                        />
                      </td>
                      <td>
                        <input
                          className="input-box"
                          style={{ height: 34, fontSize: "0.8rem" }}
                          value={row.nextMilestone}
                          onChange={(e) => updateProjectRow(row.id, { nextMilestone: e.target.value })}
                          placeholder="Pending deliverable"
                        />
                      </td>
                      <td>
                        <DatePicker
                          value={row.dueDate}
                          onChange={(v) => updateProjectRow(row.id, { dueDate: v })}
                        />
                      </td>
                      <td>
                        <input
                          className="input-box"
                          style={{ height: 34, fontSize: "0.8rem" }}
                          value={row.keyContacts}
                          onChange={(e) => updateProjectRow(row.id, { keyContacts: e.target.value })}
                          placeholder="Client, consultants, contractor"
                        />
                      </td>
                      <td>
                        <input
                          className="input-box"
                          style={{ height: 34, fontSize: "0.8rem" }}
                          value={row.takenOverBy}
                          onChange={(e) => updateProjectRow(row.id, { takenOverBy: e.target.value })}
                          placeholder="Successor"
                        />
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          aria-label="Remove project"
                          disabled={projectRows.length <= 1}
                          onClick={() => setProjectRows((prev) => prev.filter((r) => r.id !== row.id))}
                        >
                          <Trash2 size={13} strokeWidth={1.65} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

        <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <span className="tabular text-sm secondary">
            Checklist progress: {closedCount} of {CHECKLIST_ITEMS.length} items closed
          </span>
          <FloodButton type="submit" loading={submitting}>
            {submitting ? "Submitting..." : editId ? "Resubmit Checklist" : "Submit Checklist"}
          </FloodButton>
        </div>
      </form>

    </FormWorkspace>
  );
}
