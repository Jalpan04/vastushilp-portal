"use client";

import React, { useEffect, useState } from "react";
import { FormWorkspace } from "@/components/features/FormWorkspace";
import { FloodButton } from "@/components/ui/Button";
import { AutoGrowTextarea } from "@/components/ui/Inputs";
import { useToast } from "@/components/providers/ToastProvider";
import { playConfirmationTone } from "@/lib/audio";

export default function ProjectReportFormPage() {
  const { toast } = useToast();
  const [title, setTitle] = useState("Monthly Project Status Report");
  const [projectName, setProjectName] = useState("");
  const [summary, setSummary] = useState("");
  const [milestones, setMilestones] = useState("");
  const [coordination, setCoordination] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | undefined>();
  const [editId, setEditId] = useState<string | null>(null);
  const [revisionNote, setRevisionNote] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("edit");
    if (!id) return;
    setEditId(id);
    fetch(`/api/forms/${id}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { submission?: { title: string; project_name: string; revision_note: string; payload?: Record<string, unknown> } } | null) => {
        if (d?.submission) {
          setTitle(d.submission.title);
          setProjectName(d.submission.project_name || "");
          setRevisionNote(d.submission.revision_note || "");
          const p = d.submission.payload || {};
          if (p.summary) setSummary(String(p.summary));
          if (p.milestones) setMilestones(String(p.milestones));
          if (p.coordination) setCoordination(String(p.coordination));
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(editId ? `/api/forms/${editId}` : "/api/forms", {
        method: editId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ form_type: "project_report", title, project_name: projectName, payload: { summary, milestones, coordination } }),
      });
      const data = (await res.json()) as { error?: string; submission?: { ref_no: string } };
      if (!res.ok) {
        toast(data.error || "Failed to submit report");
        return;
      }
      setSubmittedRef(data.submission?.ref_no);
      setEditId(null);
      setRevisionNote("");
      setRefresh((n) => n + 1);
      playConfirmationTone();
      toast(editId ? `Resubmitted ${data.submission?.ref_no || "Project Report"}` : `Submitted ${data.submission?.ref_no || "Project Report"}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormWorkspace
      formType="project_report"
      title="Project Report"
      refNo={submittedRef}
      refreshTrigger={refresh}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="stack-md">
        {revisionNote && (
          <div className="banner no-print" style={{ borderColor: "var(--danger)", color: "var(--danger)" }}>
            <span><strong>Revision requested:</strong> {revisionNote}</span>
          </div>
        )}
        <div className="grid-2">
          <label className="field">
            <span className="field-label">Title</span>
            <input required className="input-box" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Project Name</span>
            <input required className="input-box" value={projectName} onChange={(e) => setProjectName(e.target.value)} />
          </label>
        </div>
        <AutoGrowTextarea label="Executive Summary" rows={4} required value={summary} onChange={setSummary} />
        <AutoGrowTextarea label="Milestone Status" rows={4} value={milestones} onChange={setMilestones} />
        <AutoGrowTextarea label="Consultant Coordination" rows={3} value={coordination} onChange={setCoordination} />
        <div className="row no-print" style={{ justifyContent: "flex-end" }}>
          <FloodButton type="submit" loading={submitting}>
            {submitting ? "Submitting..." : editId ? "Resubmit Report" : "Submit Report"}
          </FloodButton>
        </div>
      </form>
    </FormWorkspace>
  );
}
