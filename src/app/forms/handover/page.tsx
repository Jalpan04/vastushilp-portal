"use client";

import React, { useEffect, useState } from "react";
import { FormWorkspace } from "@/components/features/FormWorkspace";
import { FloodButton } from "@/components/ui/Button";
import { DatePicker } from "@/components/ui/DatePicker";
import { DirectoryUser, EmployeePicker } from "@/components/ui/EmployeePicker";
import { AutoGrowTextarea, Checkbox, Select } from "@/components/ui/Inputs";
import { useToast } from "@/components/providers/ToastProvider";
import { playConfirmationTone } from "@/lib/audio";
import { todayLocalIso } from "@/lib/format";

const ASSET_ITEMS = [
  "Studio Keys / Main Door Tag",
  "Workstation / Laptop & Charger",
  "External Project Hard Drive",
  "Archicad / Software Dongle",
  "Physical Material Samples / Site Folder",
];

export default function HandoverFormPage() {
  const { toast } = useToast();
  const [track, setTrack] = useState("Project Transfer");
  const [effectiveDate, setEffectiveDate] = useState(() => todayLocalIso());
  const [recipient, setRecipient] = useState<DirectoryUser | null>(null);
  const [projectName, setProjectName] = useState("");
  const [projectTouched, setProjectTouched] = useState(false);
  const [serverPaths, setServerPaths] = useState("");
  const [pathsTouched, setPathsTouched] = useState(false);
  const [pendingTasks, setPendingTasks] = useState("");
  const [tasksTouched, setTasksTouched] = useState(false);
  const [assets, setAssets] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | undefined>();
  const [editId, setEditId] = useState<string | null>(null);
  const [revisionNote, setRevisionNote] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("edit");
    if (!id) {
      try {
        const raw = localStorage.getItem("sangath_draft_handover");
        if (raw) {
          const d = JSON.parse(raw) as Record<string, unknown>;
          if (d.track) setTrack(String(d.track));
          if (d.projectName) setProjectName(String(d.projectName));
          if (d.serverPaths) setServerPaths(String(d.serverPaths));
          if (d.pendingTasks) setPendingTasks(String(d.pendingTasks));
          if (Array.isArray(d.assets)) setAssets(d.assets.map(String));
        }
      } catch {}
      return;
    }
    setEditId(id);
    fetch(`/api/forms/${id}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { submission?: { project_name: string; revision_note: string; payload?: Record<string, unknown> } } | null) => {
        if (d?.submission) {
          setProjectName(d.submission.project_name || "");
          setRevisionNote(d.submission.revision_note || "");
          const p = d.submission.payload || {};
          if (p.track) setTrack(String(p.track));
          if (p.effectiveDate) setEffectiveDate(String(p.effectiveDate));
          if (p.recipientId && p.recipientName) {
            setRecipient({
              id: Number(p.recipientId),
              name: String(p.recipientName),
              email: String(p.recipientEmail || ""),
              designation: "",
            });
          }
          if (p.serverPaths) setServerPaths(String(p.serverPaths));
          if (p.pendingTasks) setPendingTasks(String(p.pendingTasks));
          if (Array.isArray(p.assets)) setAssets(p.assets.map(String));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (editId || submittedRef) return;
    try {
      localStorage.setItem(
        "sangath_draft_handover",
        JSON.stringify({ track, projectName, serverPaths, pendingTasks, assets })
      );
    } catch {}
  }, [track, projectName, serverPaths, pendingTasks, assets, editId, submittedRef]);

  const resetForm = () => {
    setTrack("Project Transfer");
    setEffectiveDate(new Date().toISOString().slice(0, 10));
    setRecipient(null);
    setProjectName("");
    setProjectTouched(false);
    setServerPaths("");
    setPathsTouched(false);
    setPendingTasks("");
    setTasksTouched(false);
    setAssets([]);
    setSubmittedRef(undefined);
    setEditId(null);
    setRevisionNote("");
    try { localStorage.removeItem("sangath_draft_handover"); } catch {}
  };

  const toggleAsset = (item: string, checked: boolean) => {
    setAssets((prev) => (checked ? [...prev, item] : prev.filter((x) => x !== item)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient) {
      toast("Select the colleague receiving this handover");
      return;
    }
    setSubmitting(true);
    try {
      const title = `${track} — ${recipient.name}`;
      const res = await fetch(editId ? `/api/forms/${editId}` : "/api/forms", {
        method: editId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          form_type: "handover",
          title,
          project_name: projectName,
          payload: {
            track,
            effectiveDate,
            recipientId: recipient.id,
            recipientName: recipient.name,
            recipientEmail: recipient.email,
            serverPaths,
            pendingTasks,
            assets,
          },
        }),
      });
      const data = (await res.json()) as { error?: string; submission?: { ref_no: string } };
      if (!res.ok) {
        toast(data.error || "Could not submit handover");
        return;
      }
      setSubmittedRef(data.submission?.ref_no);
      setEditId(null);
      setRevisionNote("");
      try { localStorage.removeItem("sangath_draft_handover"); } catch {}
      setRefresh((n) => n + 1);
      if (window.location.search) window.history.replaceState(null, "", "/forms/handover");
      playConfirmationTone();
      toast(editId ? `Resubmitted ${data.submission?.ref_no}` : `Submitted ${data.submission?.ref_no}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormWorkspace
      formType="handover"
      title="Employee Handover"
      refNo={submittedRef}
      onNewSubmission={resetForm}
      refreshTrigger={refresh}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="stack-lg">
        {revisionNote && (
          <div className="banner no-print" style={{ borderColor: "var(--danger)", color: "var(--danger)" }}>
            <span><strong>Revision requested:</strong> {revisionNote}</span>
          </div>
        )}

        <div className="grid-2">
          <Select
            label="Handover Track"
            value={track}
            onChange={setTrack}
            options={["Project Transfer", "Extended Leave Coverage", "Exit Handover"].map((v) => ({
              value: v,
              label: v,
            }))}
          />
          <DatePicker label="Effective Date" value={effectiveDate} onChange={setEffectiveDate} />
        </div>

        <div className="grid-2">
          <EmployeePicker
            label="Handover Recipient"
            value={recipient}
            onChange={setRecipient}
            placeholder="Select colleague taking over..."
          />
          <label className="field">
            <span className="field-label">Active Project(s)</span>
            <input
              required
              className={`input-box ${projectTouched && !projectName.trim() ? "error" : ""}`}
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              onBlur={() => setProjectTouched(true)}
              placeholder="e.g. Ahmedabad Civic Pavilion"
            />
            {projectTouched && !projectName.trim() && (
              <span className="field-error">Enter at least one active project.</span>
            )}
          </label>
        </div>

        <div className="grid-2" style={{ alignItems: "start" }}>
          <AutoGrowTextarea
            label="Server Paths, Drawings & BIM Files"
            rows={4}
            required
            value={serverPaths}
            onChange={setServerPaths}
            onBlur={() => setPathsTouched(true)}
            error={pathsTouched && !serverPaths.trim() ? "List server file paths or drawing revisions." : undefined}
            placeholder="List Archicad PLN/BIMcloud paths, latest drawing revisions, and consultant folders..."
          />

          <AutoGrowTextarea
            label="Pending Action Items & Deadlines"
            rows={4}
            required
            value={pendingTasks}
            onChange={setPendingTasks}
            onBlur={() => setTasksTouched(true)}
            error={tasksTouched && !pendingTasks.trim() ? "Summarize pending action items." : undefined}
            placeholder="Open RFIs, upcoming municipal/client submissions, site visits..."
          />
        </div>

        <div className="stack-sm">
          <span className="field-label">Studio Assets Returned / Transferred</span>
          <div className="grid-2" style={{ gap: "10px 24px" }}>
            {ASSET_ITEMS.map((item) => (
              <Checkbox
                key={item}
                checked={assets.includes(item)}
                onChange={(c) => toggleAsset(item, c)}
                label={item}
              />
            ))}
          </div>
        </div>

        <div className="row no-print" style={{ justifyContent: "flex-end" }}>
          <FloodButton type="submit" loading={submitting}>
            {submitting ? "Submitting..." : editId ? "Resubmit Handover" : "Submit Handover"}
          </FloodButton>
        </div>
      </form>
    </FormWorkspace>
  );
}
