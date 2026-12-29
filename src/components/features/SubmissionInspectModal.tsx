"use client";

import React, { useEffect, useState } from "react";
import { FileText, Pencil, Printer } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { FloodButton, Spinner } from "@/components/ui/Button";
import { ImageViewer, ViewerImage } from "@/components/ui/ImageViewer";
import { SubmissionDetailView } from "@/components/features/SubmissionDetailView";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { downloadExperienceLetterDocx, downloadHandoverChecklistDocx } from "@/lib/deboarding-docx";
import {
  type ExperienceProjectItem,
  type FileHandoverRow,
  type HandoverChecklistEntry,
  type ProjectStatusRow,
  type PronounSet,
  type SignoffRow,
} from "@/lib/deboarding";
import { FORM_ROUTE, formatBytes, formatCurrency, formatDateTime, statusBadgeClass } from "@/lib/format";

interface FullSubmission {
  id: number;
  ref_no: string;
  form_type: string;
  title: string;
  project_name: string;
  author_name: string;
  status: string;
  revision_note: string;
  total_amount: number;
  payload: Record<string, unknown>;
  attachments: Array<{ id: number; filename: string; mime_type?: string; size_bytes: number }>;
  submitted_at: string;
}

export function SubmissionInspectModal({
  submissionId,
  onClose,
  onUpdated,
}: {
  submissionId: number | null;
  onClose: () => void;
  onUpdated?: () => void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [sub, setSub] = useState<FullSubmission | null>(null);
  const [loading, setLoading] = useState(false);
  const [signing, setSigning] = useState(false);
  const [exportingWord, setExportingWord] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(-1);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (!submissionId) {
      setSub(null);
      setViewerIndex(-1);
      setLoadError("");
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    fetch(`/api/forms/${submissionId}`, { cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) {
          const errBody = (await r.json().catch(() => ({}))) as { error?: string };
          throw new Error(errBody.error || "Could not load submission.");
        }
        return (await r.json()) as { submission?: FullSubmission };
      })
      .then((d) => {
        setSub(d?.submission || null);
        if (!d?.submission) setLoadError("Submission not found.");
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setSub(null);
        setLoadError(err instanceof Error ? err.message : "Could not load submission.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, [submissionId]);

  const isImageAtt = (att: FullSubmission["attachments"][number]) =>
    Boolean(att.mime_type?.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(att.filename));

  const imageAtts: ViewerImage[] = sub
    ? sub.attachments
        .filter(isImageAtt)
        .map((att) => ({
          id: att.id,
          src: `/api/attachments/${att.id}`,
          filename: att.filename,
          sizeBytes: att.size_bytes,
        }))
    : [];

  const canSign = Boolean(
    sub &&
      user &&
      sub.form_type === "leave" &&
      ((Number(sub.payload.signatory1Id) === user.id && sub.payload.signatory1Status === "pending") ||
        (Number(sub.payload.signatory2Id) === user.id && sub.payload.signatory2Status === "pending"))
  );

  const handleSign = async (decision: "approved" | "declined") => {
    if (!sub) return;
    setSigning(true);
    try {
      const res = await fetch(`/api/forms/${sub.id}/sign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const data = (await res.json()) as { ok?: boolean; payload?: Record<string, unknown>; status?: string; error?: string };
      if (!res.ok) {
        toast(data.error || "Could not record signature");
        return;
      }
      toast(decision === "approved" ? `Signed ${sub.ref_no}` : `Declined ${sub.ref_no}`);
      setSub((prev) => (prev ? { ...prev, payload: data.payload || prev.payload, status: data.status || prev.status } : prev));
      onUpdated?.();
    } finally {
      setSigning(false);
    }
  };

  const editRoute = sub
    ? sub.form_type === "handover"
      ? sub.payload?.deboardingKind === "experience_letter"
        ? "/work/deboarding/experience-letter"
        : "/work/deboarding/checklist"
      : FORM_ROUTE[sub.form_type]
    : undefined;

  const canEdit = Boolean(
    sub &&
      editRoute &&
      (sub.status === "submitted" || sub.status === "needs_revision" || sub.form_type === "mom")
  );

  const openEdit = () => {
    if (!sub || !editRoute) return;
    onClose();
    window.location.assign(`${editRoute}?edit=${sub.id}`);
  };

  const handleDownloadDeboardingWord = async () => {
    if (!sub) return;
    setExportingWord(true);
    try {
      const p = sub.payload || {};
      if (p.deboardingKind === "experience_letter") {
        await downloadExperienceLetterDocx({
          issueDate: String(p.issueDate || ""),
          detailIssueDate: String(p.detailIssueDate || ""),
          salutation: String(p.salutation || "Mr."),
          employeeName: String(p.employeeName || ""),
          pronouns: (p.pronouns === "she" || p.pronouns === "they" ? p.pronouns : "he") as PronounSet,
          designation: String(p.designation || "Architect"),
          fromPeriod: String(p.fromPeriod || ""),
          toPeriod: String(p.toPeriod || ""),
          projects: Array.isArray(p.projects) ? (p.projects as ExperienceProjectItem[]) : [],
          signatoryName: String(p.signatoryName || "Rajeev Kathpalia"),
          signatoryTitle: String(p.signatoryTitle || ""),
        });
      } else {
        await downloadHandoverChecklistDocx({
          details: (p.details || {}) as Parameters<typeof downloadHandoverChecklistDocx>[0]["details"],
          closedCount: Number(p.closedCount || 0),
          entries: (p.entries || {}) as Record<string, HandoverChecklistEntry>,
          fileRows: Array.isArray(p.fileRows) ? (p.fileRows as FileHandoverRow[]) : [],
          projectRows: Array.isArray(p.projectRows) ? (p.projectRows as ProjectStatusRow[]) : [],
          signoffs: Array.isArray(p.signoffs) ? (p.signoffs as SignoffRow[]) : [],
        });
      }
      toast("Word document downloaded");
    } catch {
      toast("Could not generate Word document");
    } finally {
      setExportingWord(false);
    }
  };

  return (
    <>
      <Modal
        open={Boolean(submissionId)}
        onClose={onClose}
        size="lg"
        title={sub ? sub.title : loadError ? "Unable to Load" : "Loading submission..."}
        subtitle={sub ? `${sub.ref_no} · ${sub.author_name}` : undefined}
        footer={
          sub && (
            <div className="row-between" style={{ width: "100%" }}>
              {sub.payload?.deboardingKind ? (
                <button
                  type="button"
                  className="btn btn-hairline btn-sm"
                  disabled={exportingWord}
                  onClick={() => void handleDownloadDeboardingWord()}
                >
                  <FileText size={14} strokeWidth={1.65} /> {exportingWord ? "Preparing Word..." : "Download Word"}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    document.body.classList.add("printing-modal");
                    const cleanup = () => {
                      document.body.classList.remove("printing-modal");
                      window.removeEventListener("afterprint", cleanup);
                    };
                    window.addEventListener("afterprint", cleanup);
                    window.print();
                    window.setTimeout(cleanup, 1000);
                  }}
                >
                  <Printer size={14} strokeWidth={1.65} /> Print
                </button>
              )}
              <div className="row" style={{ gap: 8 }}>
                {canSign && (
                  <>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      disabled={signing}
                      onClick={() => void handleSign("declined")}
                    >
                      Decline
                    </button>
                    <FloodButton size="sm" loading={signing} onClick={() => void handleSign("approved")}>
                      Approve Signature
                    </FloodButton>
                  </>
                )}
                {canEdit && (
                  <button type="button" className="btn btn-ink btn-sm" onClick={openEdit}>
                    <Pencil size={13} strokeWidth={1.65} />{" "}
                    {sub.status === "needs_revision" ? "Revise & Resubmit" : "Edit Submission"}
                  </button>
                )}
                <button type="button" className="btn btn-hairline btn-sm" onClick={onClose}>
                  Close
                </button>
              </div>
            </div>
          )
        }
      >
        {loading && (
          <div className="row" style={{ padding: "24px 0", justifyContent: "center" }}>
            <Spinner />
          </div>
        )}

        {!loading && loadError && (
          <div className="text-sm" style={{ color: "var(--danger)", padding: "16px 0" }}>
            {loadError}
          </div>
        )}

        {!loading && !loadError && sub && (
          <div className="stack-md">
            <div className="row-between">
              <div className="tabular muted text-xs">
                {sub.project_name || "No project"} · {formatDateTime(sub.submitted_at)}
              </div>
              <span className={statusBadgeClass(sub.status)}>
                {sub.status.replace("_", " ")}
              </span>
            </div>

            {sub.revision_note && (
              <div className="banner" style={{ borderColor: "var(--danger)", color: "var(--danger)" }}>
                <span><strong>Admin Note:</strong> {sub.revision_note}</span>
              </div>
            )}

            {sub.total_amount > 0 && (
              <div
                style={{ padding: "12px 16px", background: "var(--surface)", border: "1px solid var(--hairline)" }}
                className="row-between"
              >
                <span className="tabular muted text-xs">Total Claim</span>
                <span className="tabular" style={{ fontSize: "1.35rem", fontWeight: 500 }}>
                  {formatCurrency(sub.total_amount)}
                </span>
              </div>
            )}

            <SubmissionDetailView formType={sub.form_type} payload={sub.payload} />

            {sub.attachments?.length > 0 && (
              <div className="stack-sm">
                <div className="section-label">Receipts &amp; Photos</div>
                <div className="stack-sm">
                  {sub.attachments.map((att) => {
                    const isImg = isImageAtt(att);
                    if (isImg) {
                      const imgIdx = imageAtts.findIndex((x) => x.id === att.id);
                      return (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => setViewerIndex(imgIdx)}
                          className="card"
                          style={{
                            padding: 10,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 12,
                            width: "100%",
                            textAlign: "left",
                            cursor: "pointer",
                          }}
                        >
                          <div className="row">
                            <img
                              src={`/api/attachments/${att.id}`}
                              alt={att.filename}
                              style={{ width: 48, height: 48, objectFit: "cover", border: "1px solid var(--hairline)" }}
                            />
                            <span className="text-sm">{att.filename}</span>
                          </div>
                          <span className="tabular muted text-xs">{formatBytes(att.size_bytes)} · View</span>
                        </button>
                      );
                    }
                    return (
                      <a
                        key={att.id}
                        href={`/api/attachments/${att.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="card"
                        style={{ padding: 10, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}
                      >
                        <span className="text-sm">{att.filename}</span>
                        <span className="tabular muted text-xs">{formatBytes(att.size_bytes)}</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ImageViewer
        images={imageAtts}
        index={viewerIndex}
        onClose={() => setViewerIndex(-1)}
        onChangeIndex={setViewerIndex}
      />
    </>
  );
}
