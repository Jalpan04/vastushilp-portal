"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, Lock, Search, X } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { FloodButton } from "@/components/ui/Button";
import { HairlineFigure } from "@/components/ui/HairlineFigure";
import { SectionNav, WORK_LINKS } from "@/components/features/SectionNav";
import { SubmissionInspectModal } from "@/components/features/SubmissionInspectModal";
import { FORM_ROUTE, formatCurrency, formatDate, statusBadgeClass } from "@/lib/format";

interface Submission {
  id: number;
  ref_no: string;
  form_type: string;
  title: string;
  project_name: string;
  status: string;
  revision_note: string;
  total_amount: number;
  submitted_at: string;
}

const TYPE_LABELS: Record<string, string> = {
  "": "All",
  travel: "Reimbursement",
  leave: "Leave",
  handover: "Handover",
  snag: "Snag",
  site_report: "Site Report",
  project_report: "Project Report",
};

interface PendingSignRow extends Submission {
  author_name: string;
}

export default function MySubmissionsPage() {
  const { user, openSignIn } = useAuth();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [pendingSigns, setPendingSigns] = useState<PendingSignRow[]>([]);
  const [filterType, setFilterType] = useState("");
  const [filterQ, setFilterQ] = useState("");
  const [sortBy, setSortBy] = useState<"ref_no" | "submitted_at">("submitted_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [inspectId, setInspectId] = useState<number | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("inspect");
    if (id && Number(id) > 0) setInspectId(Number(id));
  }, []);

  useEffect(() => {
    if (!user) return;
    const qs = new URLSearchParams();
    if (filterType) qs.set("type", filterType);
    fetch(`/api/forms?${qs.toString()}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { submissions: [] }))
      .then((d: { submissions: Submission[] }) =>
        setSubmissions((d.submissions || []).filter((s) => s.form_type !== "mom"))
      )
      .catch(() => {});

    fetch("/api/forms?pending_sign=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { submissions: [] }))
      .then((d: { submissions: PendingSignRow[] }) => setPendingSigns(d.submissions || []))
      .catch(() => {});
  }, [user, filterType, reloadTick]);

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(col);
      setSortDir("desc");
    }
  };

  const SortIcon = ({ col }: { col: typeof sortBy }) =>
    sortBy !== col ? (
      <ArrowUpDown size={12} strokeWidth={1.65} className="muted" />
    ) : sortDir === "asc" ? (
      <ArrowUp size={12} strokeWidth={1.65} />
    ) : (
      <ArrowDown size={12} strokeWidth={1.65} />
    );

  const q = filterQ.trim().toLowerCase();
  const filtered = q
    ? submissions.filter(
        (s) =>
          (s.ref_no || "").toLowerCase().includes(q) ||
          (s.title || "").toLowerCase().includes(q) ||
          (s.project_name || "").toLowerCase().includes(q) ||
          (s.status || "").toLowerCase().includes(q)
      )
    : submissions;

  const sorted = [...filtered].sort((a, b) => {
    const av = String(a[sortBy] || "");
    const bv = String(b[sortBy] || "");
    return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
  });

  const badge = statusBadgeClass;

  if (!user) {
    return (
      <div className="container page-section">
        <div className="page-header">
          <h1 className="page-title">My Submissions</h1>
        </div>
        <SectionNav links={WORK_LINKS} />
        <div className="access-gate">
          <div className="row" style={{ marginBottom: 10 }}>
            <Lock size={18} strokeWidth={1.65} />
            <h2>Employee Access Required</h2>
          </div>
          <p className="secondary text-sm" style={{ marginBottom: 16 }}>
            Sign in with your studio email to track your claims, leave requests, and reports.
          </p>
          <FloodButton size="sm" onClick={openSignIn}>Sign In</FloodButton>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-section">
      <div className="page-header">
        <h1 className="page-title">My Submissions</h1>
      </div>
      <SectionNav links={WORK_LINKS} />

      {pendingSigns.length > 0 && (
        <section style={{ marginBottom: 32 }}>
          <div className="section-head">
            <h2 className="section-label" style={{ color: "var(--accent)" }}>
              Awaiting Your Signature ({pendingSigns.length})
            </h2>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ref No.</th>
                  <th>Applicant</th>
                  <th>Leave Request</th>
                  <th>Submitted</th>
                  <th className="num" aria-label="Action" />
                </tr>
              </thead>
              <tbody>
                {pendingSigns.map((ps) => (
                  <tr key={ps.id} onClick={() => setInspectId(ps.id)} style={{ cursor: "pointer" }}>
                    <td>{ps.ref_no}</td>
                    <td className="cell-sans" style={{ fontWeight: 500 }}>{ps.author_name}</td>
                    <td className="cell-sans">{ps.title}</td>
                    <td className="muted">{formatDate(ps.submitted_at)}</td>
                    <td className="num">
                      <button
                        type="button"
                        className="btn btn-ink btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setInspectId(ps.id);
                        }}
                      >
                        Review &amp; Sign
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="section-head">
        <div className="filter-bar">
          {Object.entries(TYPE_LABELS).map(([key, label]) => (
            <button
              key={key || "all"}
              type="button"
              className={`filter-chip ${filterType === key ? "active" : ""}`}
              onClick={() => setFilterType(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="input-search-wrap" style={{ position: "relative" }}>
          <Search size={14} strokeWidth={1.65} className="input-search-icon" />
          <input
            className="input-box"
            style={{ width: 220, paddingRight: filterQ ? 28 : 10 }}
            placeholder="Search project or ref..."
            value={filterQ}
            onChange={(e) => setFilterQ(e.target.value)}
          />
          {filterQ && (
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              style={{ position: "absolute", right: 2, top: "50%", transform: "translateY(-50%)", padding: 4 }}
              onClick={() => setFilterQ("")}
              aria-label="Clear filter"
            >
              <X size={13} strokeWidth={1.65} />
            </button>
          )}
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="empty-state">
          <HairlineFigure variant="grid" size={124} />
          <div>No submissions match this filter.</div>
        </div>
      ) : (
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th><button type="button" className="sort-th" onClick={() => toggleSort("ref_no")}>Ref No. <SortIcon col="ref_no" /></button></th>
              <th>Type</th>
              <th>Title</th>
              <th>Project</th>
              <th>Status</th>
              <th className="num">Amount</th>
              <th><button type="button" className="sort-th" onClick={() => toggleSort("submitted_at")}>Submitted <SortIcon col="submitted_at" /></button></th>
              <th className="num" aria-label="Action" />
            </tr>
          </thead>
          <tbody>
            {sorted.map((s) => (
              <tr key={s.id} onClick={() => setInspectId(s.id)} style={{ cursor: "pointer" }}>
                <td>{s.ref_no}</td>
                <td className="cell-sans muted">{TYPE_LABELS[s.form_type] || s.form_type.replace("_", " ")}</td>
                <td className="cell-sans">
                  <div style={{ fontWeight: 500 }}>{s.title}</div>
                  {s.revision_note && (
                    <div className="text-xs" style={{ color: "var(--danger)", marginTop: 2 }}>
                      Note: {s.revision_note}
                    </div>
                  )}
                </td>
                <td className="cell-sans">{s.project_name || "—"}</td>
                <td><span className={badge(s.status)}>{s.status.replace("_", " ")}</span></td>
                <td className="num">{s.total_amount > 0 ? formatCurrency(s.total_amount) : "—"}</td>
                <td className="muted">{formatDate(s.submitted_at)}</td>
                <td className="num">
                  {s.status === "needs_revision" ? (
                    <Link
                      href={`${FORM_ROUTE[s.form_type] || "/forms"}?edit=${s.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="btn btn-ink btn-sm"
                    >
                      Revise
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectId(s.id);
                      }}
                    >
                      View
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
      <SubmissionInspectModal
        submissionId={inspectId}
        onClose={() => setInspectId(null)}
        onUpdated={() => setReloadTick((n) => n + 1)}
      />
    </div>
  );
}
