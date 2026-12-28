"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, FileText, Lock, Plus, Printer, RotateCcw } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { BackLink } from "@/components/ui/BackLink";
import { FloodButton } from "@/components/ui/Button";
import { PrintHeader, PrintSignoff } from "@/components/ui/PrintHeader";
import { SubmissionInspectModal } from "./SubmissionInspectModal";
import { formatDate, statusBadgeClass, todayLocalIso } from "@/lib/format";

interface SubmissionRow {
  id: number;
  ref_no: string;
  title: string;
  project_name: string;
  status: string;
  revision_note: string;
  submitted_at: string;
}

interface FormWorkspaceProps {
  formType: "travel" | "leave" | "handover" | "mom" | "snag" | "site_report" | "project_report";
  title: string;
  backHref?: string;
  refNo?: string;
  customPrint?: boolean;
  onDownloadWord?: () => void;
  wordLoading?: boolean;
  onResetDraft?: () => void;
  onNewSubmission?: () => void;
  refreshTrigger?: number;
  children: React.ReactNode;
}

export function FormWorkspace({
  formType,
  title,
  backHref,
  refNo,
  customPrint = false,
  onDownloadWord,
  wordLoading = false,
  onResetDraft,
  onNewSubmission,
  refreshTrigger = 0,
  children,
}: FormWorkspaceProps) {
  const { user, openSignIn } = useAuth();
  const [history, setHistory] = useState<SubmissionRow[]>([]);
  const [inspectId, setInspectId] = useState<number | null>(null);

  const isCoreForm = formType === "travel" || formType === "leave" || formType === "handover";
  const parentHref = backHref || (isCoreForm ? "/work" : "/formats");

  useEffect(() => {
    if (!user) return;
    fetch(`/api/forms?type=${encodeURIComponent(formType)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { submissions: [] }))
      .then((d: { submissions: SubmissionRow[] }) => setHistory(d.submissions || []))
      .catch(() => {});
  }, [user, formType, refreshTrigger]);

  useEffect(() => {
    if (refNo) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [refNo]);

  return (
    <div className="container page-section">
      <BackLink fallbackHref={parentHref} />

      <div className="page-header no-print">
        <h1 className="page-title">{title}</h1>
        {!refNo && (
          <div className="row">
            {onResetDraft && user && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={onResetDraft}>
                <RotateCcw size={13} strokeWidth={1.65} /> Clear Draft
              </button>
            )}
            {onDownloadWord ? (
              <FloodButton size="sm" loading={wordLoading} onClick={onDownloadWord}>
                <FileText size={14} strokeWidth={1.65} /> {wordLoading ? "Preparing Word..." : "Download Word"}
              </FloodButton>
            ) : (
              <button type="button" className="btn btn-hairline btn-sm" onClick={() => window.print()}>
                <Printer size={14} strokeWidth={1.65} /> Print
              </button>
            )}
          </div>
        )}
      </div>

      {!user ? (
        <div className="access-gate no-print">
          <div className="row" style={{ marginBottom: 10 }}>
            <Lock size={18} strokeWidth={1.65} />
            <h2>Employee Access Required</h2>
          </div>
          <p className="secondary text-sm" style={{ marginBottom: 16 }}>
            Sign in with your studio account to submit {title.toLowerCase()} online.
          </p>
          <div className="row">
            <FloodButton size="sm" onClick={openSignIn}>Sign In</FloodButton>
            <Link href={parentHref} className="btn btn-hairline btn-sm">Back</Link>
          </div>
        </div>
      ) : (
        <>
          {refNo && (
            <div className="card no-print stack-md" style={{ borderColor: "var(--success)", maxWidth: 620, padding: 28 }}>
              <div className="row">
                <CheckCircle2 size={20} strokeWidth={1.65} style={{ color: "var(--success)" }} />
                <div>
                  <h2 style={{ fontSize: "1.1rem", fontWeight: 500 }}>Submitted as {refNo}</h2>
                  <p className="secondary text-sm">
                    Logged for review. Print a copy for records or track status in Inbox.
                  </p>
                </div>
              </div>
              <div className="row">
                {onDownloadWord ? (
                  <button type="button" className="btn btn-ink btn-sm" disabled={wordLoading} onClick={onDownloadWord}>
                    <FileText size={14} strokeWidth={1.65} /> {wordLoading ? "Preparing Word..." : "Download Word"}
                  </button>
                ) : (
                  <button type="button" className="btn btn-ink btn-sm" onClick={() => window.print()}>
                    <Printer size={14} strokeWidth={1.65} /> Print Copy
                  </button>
                )}
                <Link
                  href={isCoreForm ? "/submissions" : "/formats"}
                  className="btn btn-hairline btn-sm"
                >
                  {isCoreForm ? "Inbox" : "Back to Formats"}
                </Link>
                {onNewSubmission && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={onNewSubmission}>
                    <Plus size={14} strokeWidth={1.65} /> New Submission
                  </button>
                )}
              </div>
            </div>
          )}

          {customPrint ? (
            <div className={refNo ? "print-only" : undefined}>
              {children}
            </div>
          ) : (
            <table className={`vss-print-shell ${refNo ? "print-only" : ""}`}>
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
                    <PrintHeader
                      docTitle={title}
                      refNo={refNo || "DRAFT"}
                      date={formatDate(todayLocalIso())}
                      submittedBy={user ? `${user.name} (${user.email})` : undefined}
                    />
                    {children}
                    <PrintSignoff />
                  </td>
                </tr>
              </tbody>
            </table>
          )}

          {history.length > 0 && (
            <section className="no-print" style={{ marginTop: 48 }}>
              <div className="section-head">
                <h2 className="section-label">Previous Submissions</h2>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Ref No.</th>
                      <th>Title</th>
                      <th>Project</th>
                      <th>Status</th>
                      <th>Submitted</th>
                      <th>Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h) => (
                      <tr key={h.id} onClick={() => setInspectId(h.id)} style={{ cursor: "pointer" }}>
                        <td>{h.ref_no}</td>
                        <td className="cell-sans" style={{ fontWeight: 500 }}>{h.title}</td>
                        <td className="cell-sans">{h.project_name || "—"}</td>
                        <td><span className={statusBadgeClass(h.status)}>{h.status.replace("_", " ")}</span></td>
                        <td className="muted">{formatDate(h.submitted_at)}</td>
                        <td className="cell-sans muted">{h.revision_note || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          <SubmissionInspectModal submissionId={inspectId} onClose={() => setInspectId(null)} />
        </>
      )}
    </div>
  );
}
