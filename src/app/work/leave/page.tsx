"use client";

import React, { useEffect, useRef, useState } from "react";
import { FormWorkspace } from "@/components/features/FormWorkspace";
import { FloodButton } from "@/components/ui/Button";
import { LeaveDayEntry, LeaveDayPicker } from "@/components/ui/DatePicker";
import { DirectoryUser, EmployeePicker } from "@/components/ui/EmployeePicker";
import { AutoGrowTextarea, Checkbox } from "@/components/ui/Inputs";
import { VssPrintSheet } from "@/components/ui/PrintHeader";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { playConfirmationTone } from "@/lib/audio";
import { formatDate, todayLocalIso } from "@/lib/format";

const LEAVE_PURPOSES = [
  "Social",
  "Health",
  "Religious",
  "Family Related",
  "Academic",
  "Others",
] as const;

function formatShortDdMmYy(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec((iso || "").trim());
  if (!m) return iso;
  return `${m[3]}-${m[2]}-${m[1].slice(2)}`;
}

function expandRangeToFullDays(start: string, end: string): LeaveDayEntry[] {
  const s = new Date(`${start}T00:00:00`);
  const e = new Date(`${end}T00:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return [];
  const out: LeaveDayEntry[] = [];
  const cur = new Date(s);
  let guard = 0;
  while (cur <= e && guard < 60) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, "0");
    const d = String(cur.getDate()).padStart(2, "0");
    out.push({ date: `${y}-${m}-${d}`, duration: "full" });
    cur.setDate(cur.getDate() + 1);
    guard++;
  }
  return out;
}

export default function LeaveFormPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [applicantName, setApplicantName] = useState("");
  const [designation, setDesignation] = useState("");
  const [projectName, setProjectName] = useState("");
  const [selectedDays, setSelectedDays] = useState<LeaveDayEntry[]>(() => [
    { date: todayLocalIso(), duration: "full" },
  ]);
  const [purpose, setPurpose] = useState<string>("Social");
  const [otherPurpose, setOtherPurpose] = useState("");
  const [applicationDate, setApplicationDate] = useState(() => todayLocalIso());
  const [signatory1, setSignatory1] = useState<DirectoryUser | null>(null);
  const [signatory2, setSignatory2] = useState<DirectoryUser | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | undefined>();
  const [editId, setEditId] = useState<string | null>(null);
  const [revisionNote, setRevisionNote] = useState("");
  const [refresh, setRefresh] = useState(0);

  const prefilledRef = useRef(false);

  useEffect(() => {
    if (user && !prefilledRef.current) {
      prefilledRef.current = true;
      setApplicantName((prev) => prev || user.name || "");
      setDesignation((prev) => prev || user.designation || "");
    }
  }, [user]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("edit");
    if (!id) return;
    setEditId(id);
    fetch(`/api/forms/${encodeURIComponent(id)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { submission?: { project_name: string; revision_note: string; payload?: Record<string, unknown> } } | null) => {
        if (d?.submission) {
          setProjectName(d.submission.project_name || "");
          setRevisionNote(d.submission.revision_note || "");
          const p = d.submission.payload || {};
          if (p.applicantName) setApplicantName(String(p.applicantName));
          if (p.designation) setDesignation(String(p.designation));
          if (Array.isArray(p.selectedDays) && p.selectedDays.length > 0) {
            setSelectedDays(
              (p.selectedDays as Array<{ date?: unknown; duration?: unknown }>)
                .filter((d) => typeof d?.date === "string")
                .map((d) => ({
                  date: String(d.date),
                  duration: d.duration === "half" ? "half" : "full",
                }))
            );
          } else if (p.startDate && p.endDate) {
            const expanded = expandRangeToFullDays(String(p.startDate), String(p.endDate));
            if (expanded.length > 0) setSelectedDays(expanded);
          }
          if (Array.isArray(p.purposes) && p.purposes.length > 0) setPurpose(String(p.purposes[0]));
          else if (p.purpose) setPurpose(String(p.purpose));
          if (p.otherPurpose) setOtherPurpose(String(p.otherPurpose));
          if (p.applicationDate) setApplicationDate(String(p.applicationDate));
          if (p.signatory1Id && p.signatory1Name) {
            setSignatory1({
              id: Number(p.signatory1Id),
              name: String(p.signatory1Name),
              email: String(p.signatory1Email || ""),
              designation: "",
            });
          }
          if (p.signatory2Id && p.signatory2Name) {
            setSignatory2({
              id: Number(p.signatory2Id),
              name: String(p.signatory2Name),
              email: String(p.signatory2Email || ""),
              designation: "",
            });
          }
          if (p.reason) setReason(String(p.reason));
        }
      })
      .catch(() => {});
  }, []);

  const sortedDays = [...selectedDays].sort((a, b) => a.date.localeCompare(b.date));
  const startDate = sortedDays[0]?.date || todayLocalIso();
  const endDate = sortedDays[sortedDays.length - 1]?.date || startDate;
  const days = sortedDays.reduce((sum, d) => sum + (d.duration === "half" ? 0.5 : 1), 0);
  const daysLabel = Number.isInteger(days) ? String(days) : days.toFixed(1);

  const resetForm = () => {
    setSelectedDays([{ date: todayLocalIso(), duration: "full" }]);
    setPurpose("Social");
    setOtherPurpose("");
    setApplicationDate(todayLocalIso());
    setSignatory1(null);
    setSignatory2(null);
    setProjectName("");
    setReason("");
    setSubmittedRef(undefined);
    setEditId(null);
    setRevisionNote("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sortedDays.length === 0 || days <= 0) {
      toast("Select at least one leave day on the calendar");
      return;
    }
    if (!purpose) {
      toast("Select a purpose of leave");
      return;
    }
    if (!signatory1 || !signatory2) {
      toast("Select both Team/Project Leader and General Manager");
      return;
    }
    setSubmitting(true);
    try {
      const purposeSummary =
        purpose === "Others" && otherPurpose.trim() ? `Others (${otherPurpose.trim()})` : purpose;
      const title = `Leave of Absence (${daysLabel} day${days === 1 ? "" : "s"}) — ${purposeSummary}`;
      const res = await fetch(editId ? `/api/forms/${editId}` : "/api/forms", {
        method: editId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          form_type: "leave",
          title: title.slice(0, 175),
          project_name: projectName,
          payload: {
            applicantName: applicantName || user?.name || "",
            designation: designation || user?.designation || "",
            selectedDays: sortedDays,
            startDate,
            endDate,
            days,
            purpose,
            purposes: [purpose],
            otherPurpose,
            applicationDate,
            handoverTo: signatory1.id === signatory2.id ? signatory1.name : `${signatory1.name}, ${signatory2.name}`,
            signatory1Id: signatory1.id,
            signatory1Name: signatory1.name,
            signatory1Email: signatory1.email,
            signatory1Status: "pending",
            signatory2Id: signatory2.id,
            signatory2Name: signatory2.name,
            signatory2Email: signatory2.email,
            signatory2Status: "pending",
            reason,
          },
        }),
      });
      const data = (await res.json()) as { error?: string; ref_no?: string; submission?: { ref_no: string } };
      if (!res.ok) {
        toast(data.error || "Could not submit leave application");
        return;
      }
      const ref = data.ref_no || data.submission?.ref_no;
      setSubmittedRef(ref);
      setEditId(null);
      setRevisionNote("");
      setRefresh((n) => n + 1);
      window.dispatchEvent(new Event("sangath:refresh-notifs"));
      if (window.location.search) window.history.replaceState(null, "", "/work/leave");
      playConfirmationTone();
      toast(editId ? `Resubmitted ${ref || "application"}` : `Submitted ${ref || "application"}`);
    } finally {
      setSubmitting(false);
    }
  };

  const displayName = applicantName || user?.name || "";
  const displayDesig = designation || user?.designation || "";

  return (
    <FormWorkspace
      formType="leave"
      title="Application for Leave of Absence"
      refNo={submittedRef}
      customPrint
      onNewSubmission={resetForm}
      refreshTrigger={refresh}
    >
      {/* Web Form */}
      <form onSubmit={(e) => void handleSubmit(e)} className="stack-lg no-print">
        {revisionNote && (
          <div className="banner" style={{ borderColor: "var(--danger)", color: "var(--danger)" }}>
            <span><strong>Revision requested:</strong> {revisionNote}</span>
          </div>
        )}

        <div className="grid-3">
          <label className="field">
            <span className="field-label">Name</span>
            <input required className="input-box" value={applicantName} onChange={(e) => setApplicantName(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Designation / Position</span>
            <input required className="input-box" value={designation} onChange={(e) => setDesignation(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Project</span>
            <input className="input-box" value={projectName} onChange={(e) => setProjectName(e.target.value)} placeholder="Active project" />
          </label>
        </div>

        <div className="grid-2" style={{ alignItems: "start" }}>
          <div className="field">
            <span className="field-label">Leave Dates</span>
            <LeaveDayPicker selectedDays={selectedDays} onChange={setSelectedDays} />
          </div>

          <div className="stack-md">
            <div className="stack-sm">
              <span className="field-label">Purpose of Leave</span>
              <div className="grid-3" style={{ gap: "10px 16px" }}>
                {LEAVE_PURPOSES.map((p) => (
                  <Checkbox
                    key={p}
                    checked={purpose === p}
                    onChange={() => setPurpose(p)}
                    label={p}
                  />
                ))}
              </div>
              {purpose === "Others" && (
                <input
                  className="input-box"
                  value={otherPurpose}
                  onChange={(e) => setOtherPurpose(e.target.value)}
                  placeholder="Please specify purpose..."
                />
              )}
            </div>

            <div className="grid-2">
              <EmployeePicker
                label="Team / Project Leader"
                value={signatory1}
                onChange={setSignatory1}
                excludeId={user?.id}
              />
              <EmployeePicker
                label="General Manager"
                value={signatory2}
                onChange={setSignatory2}
                excludeId={user?.id}
              />
            </div>

            <AutoGrowTextarea
              label="Notes (optional)"
              rows={2}
              maxLength={400}
              value={reason}
              onChange={setReason}
              placeholder="Handover details or remarks..."
            />
          </div>
        </div>

        <div className="row no-print" style={{ justifyContent: "flex-end" }}>
          <FloodButton type="submit" loading={submitting}>
            {submitting ? "Submitting..." : editId ? "Resubmit Application" : "Submit Application"}
          </FloodButton>
        </div>
      </form>

      {/* Exact Official VSS Multi-Page Print Sheet (Application for Leave of Absence) */}
      <VssPrintSheet>
        <div className="vss-sheet-head">
          <div className="vss-sheet-firm">VASTUSHILPA SANGATH LLP</div>
          <div className="vss-sheet-title">APPLICATION FOR LEAVE OF ABSENCE</div>
        </div>

            <div style={{ marginTop: 18 }}>
              <div className="vss-leave-row">
                <span>Name</span>
                <span>:</span>
                <div className="vss-leave-line">{displayName}</div>
              </div>
              <div className="vss-leave-row">
                <span>Designation/Position</span>
                <span>:</span>
                <div className="vss-leave-line">{displayDesig}</div>
              </div>
              <div className="vss-leave-row">
                <span>Project</span>
                <span>:</span>
                <div className="vss-leave-line">{projectName}</div>
              </div>
              <div className="vss-leave-row">
                <span>Duration of leave in days</span>
                <span>:</span>
                <div className="vss-leave-line">{daysLabel}</div>
              </div>
              <div className="vss-leave-row" style={{ alignItems: "start" }}>
                <span>Selected leave dates</span>
                <span>:</span>
                <div className="vss-leave-line">
                  {sortedDays
                    .map((d) => `${formatShortDdMmYy(d.date)} (${d.duration === "half" ? "Half" : "Full"})`)
                    .join(", ")}
                </div>
              </div>
              <div className="vss-leave-row" style={{ alignItems: "start" }}>
                <span>
                  Purpose of leave
                  <br />
                  <span style={{ fontSize: "8.5pt" }}>(please specify, if others)</span>
                </span>
                <span>:</span>
                <div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "6px 12px", fontSize: "9pt", marginBottom: 10 }}>
                    {LEAVE_PURPOSES.map((p) => {
                      const checked = purpose === p;
                      return (
                        <div key={p} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              width: 11,
                              height: 11,
                              border: "1px solid #000000",
                              fontSize: "8pt",
                              lineHeight: 1,
                            }}
                          >
                            {checked ? "✓" : ""}
                          </span>
                          <span>{p}</span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="vss-leave-line" style={{ marginBottom: 8 }}>
                    {purpose === "Others" && otherPurpose.trim() ? otherPurpose : reason}
                  </div>
                  <div className="vss-leave-line" />
                </div>
              </div>
              <div className="vss-leave-row" style={{ marginTop: 14 }}>
                <span>Date of Application</span>
                <span>:</span>
                <div className="vss-leave-line">{formatDate(applicationDate)}</div>
              </div>
            </div>

            <div style={{ marginTop: 42 }}>
              <div style={{ fontWeight: 600, fontSize: "9.5pt", marginBottom: 22 }}>Authorised by:</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 48 }}>
                <div>
                  <div style={{ minHeight: 20, borderBottom: "0.75px solid #000000", paddingBottom: 3, fontSize: "9.5pt" }}>
                    {signatory1?.name || ""}
                  </div>
                  <div style={{ paddingTop: 5, fontSize: "8.5pt" }}>Team/Project Leader</div>
                </div>
                <div>
                  <div style={{ minHeight: 20, borderBottom: "0.75px solid #000000", paddingBottom: 3, fontSize: "9.5pt" }}>
                    {signatory2?.name || ""}
                  </div>
                  <div style={{ paddingTop: 5, fontSize: "8.5pt" }}>General Manager</div>
                </div>
              </div>
            </div>
      </VssPrintSheet>
    </FormWorkspace>
  );
}
