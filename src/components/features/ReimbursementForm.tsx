"use client";

import React, { useEffect, useRef, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { FormWorkspace } from "@/components/features/FormWorkspace";
import { AccentButton } from "@/components/ui/Button";
import { DatePicker } from "@/components/ui/DatePicker";
import { DirectoryUser, EmployeePicker, StaffNameInput } from "@/components/ui/EmployeePicker";
import { Select } from "@/components/ui/Inputs";
import { VssPrintSheet } from "@/components/ui/PrintHeader";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { playConfirmationTone } from "@/lib/audio";
import { formatCurrency, todayLocalIso } from "@/lib/format";

export type ReimbursementKind = "travel" | "food" | "material";

const KIND_META: Record<
  ReimbursementKind,
  { title: string; printTitle: string; boughtBy: string; purposePlaceholder: string }
> = {
  travel: {
    title: "Travel Reimbursement",
    printTitle: "VSS LLP TRAVEL REIMBURSEMENT FORM",
    boughtBy: "Name of Applicant",
    purposePlaceholder: "",
  },
  food: {
    title: "Food Reimbursement",
    printTitle: "VSS LLP FOOD REIMBURSEMENT FORM",
    boughtBy: "Food Bought By",
    purposePlaceholder: "Site lunch / late stay",
  },
  material: {
    title: "Material Reimbursement",
    printTitle: "VSS LLP MATERIAL REIMBURSEMENT FORM",
    boughtBy: "Material Bought By",
    purposePlaceholder: "Model supplies / stationery / prints",
  },
};

interface TravelRow {
  id: string;
  site_name: string;
  location: string;
  date: string;
  mode: string;
  kilometers: string;
  team_leader: string;
  chief_accountant: string;
}

interface ExpenseRow {
  id: string;
  date: string;
  project: string;
  team_lead: string;
  purpose: string;
  amount: string;
}

const TRANSPORT_MODES = ["Two Wheeler", "Four Wheeler", "Cab / Auto", "Train / Bus", "Other"];

function makeRowId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `row-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const emptyTravelRow = (): TravelRow => ({
  id: makeRowId(),
  site_name: "",
  location: "",
  date: todayLocalIso(),
  mode: "Two Wheeler",
  kilometers: "",
  team_leader: "",
  chief_accountant: "",
});

const emptyExpenseRow = (): ExpenseRow => ({
  id: makeRowId(),
  date: todayLocalIso(),
  project: "",
  team_lead: "",
  purpose: "",
  amount: "",
});

function formatYyMmDd(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!m) return iso;
  return `${m[1].slice(2)}/${m[2]}/${m[3]}`;
}

export function ReimbursementForm({ kind }: { kind: ReimbursementKind }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const draftKey = `sangath_draft_reimbursement_${kind}_v1`;
  const meta = KIND_META[kind];

  const [applicantName, setApplicantName] = useState("");
  const [applicants, setApplicants] = useState<string[]>([]);
  const [picker, setPicker] = useState<DirectoryUser | null>(null);
  const [travelRows, setTravelRows] = useState<TravelRow[]>(() => [emptyTravelRow()]);
  const [expenseRows, setExpenseRows] = useState<ExpenseRow[]>(() => [emptyExpenseRow()]);
  const [receipts, setReceipts] = useState<Record<string, File | null>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | undefined>();
  const [editId, setEditId] = useState<string | null>(null);
  const [revisionNote, setRevisionNote] = useState("");
  const [refresh, setRefresh] = useState(0);

  const prefilledRef = useRef(false);
  const hydratedRef = useRef(false);

  useEffect(() => {
    if (user?.name && !prefilledRef.current && !editId) {
      prefilledRef.current = true;
      setApplicantName((prev) => prev || user.name);
      setApplicants((prev) => (prev.length === 0 ? [user.name] : prev));
    }
  }, [user, editId]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("edit");
    if (id) {
      setEditId(id);
      fetch(`/api/forms/${encodeURIComponent(id)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (
            d: {
              submission?: {
                revision_note: string;
                payload?: {
                  applicantName?: string;
                  applicants?: string[];
                  travelRows?: Array<Partial<TravelRow>>;
                  foodRows?: Array<Partial<ExpenseRow>>;
                };
              };
            } | null
          ) => {
            if (!d?.submission) return;
            setRevisionNote(d.submission.revision_note || "");
            const p = d.submission.payload || {};
            if (p.applicantName) setApplicantName(p.applicantName);
            if (Array.isArray(p.applicants) && p.applicants.length > 0) {
              setApplicants(p.applicants);
            } else if (kind !== "travel" && p.applicantName) {
              setApplicants(
                p.applicantName
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
              );
            }
            if (Array.isArray(p.travelRows) && p.travelRows.length > 0) {
              setTravelRows(
                p.travelRows.map((r) => ({
                  id: r.id || makeRowId(),
                  site_name: r.site_name || "",
                  location: r.location || "",
                  date: r.date || todayLocalIso(),
                  mode: r.mode || "Two Wheeler",
                  kilometers: r.kilometers || "",
                  team_leader: r.team_leader || "",
                  chief_accountant: r.chief_accountant || "",
                }))
              );
            }
            if (Array.isArray(p.foodRows) && p.foodRows.length > 0) {
              setExpenseRows(
                p.foodRows.map((r) => ({
                  id: r.id || makeRowId(),
                  date: r.date || todayLocalIso(),
                  project: r.project || "",
                  team_lead: r.team_lead || "",
                  purpose: r.purpose || "",
                  amount: r.amount || "",
                }))
              );
            }
          }
        )
        .catch(() => {});
      return;
    }

    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          travelRows?: TravelRow[];
          expenseRows?: ExpenseRow[];
          applicants?: string[];
        };
        if (Array.isArray(parsed.travelRows) && parsed.travelRows.length > 0) setTravelRows(parsed.travelRows);
        if (Array.isArray(parsed.expenseRows) && parsed.expenseRows.length > 0) setExpenseRows(parsed.expenseRows);
        if (Array.isArray(parsed.applicants) && parsed.applicants.length > 0) setApplicants(parsed.applicants);
      }
    } catch {}
    hydratedRef.current = true;
  }, [draftKey, kind]);

  useEffect(() => {
    if (!hydratedRef.current || editId) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify({ travelRows, expenseRows, applicants }));
    } catch {}
  }, [draftKey, editId, travelRows, expenseRows, applicants]);

  const addApplicant = (u: DirectoryUser | null) => {
    if (!u) return;
    setApplicants((prev) => (prev.includes(u.name) ? prev : [...prev, u.name]));
    setPicker(null);
  };

  const addCustomApplicant = (raw: string) => {
    const names = raw
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return;
    setApplicants((prev) => {
      const next = [...prev];
      for (const n of names) {
        if (!next.includes(n)) next.push(n);
      }
      return next;
    });
    setPicker(null);
  };

  const expenseTotal = expenseRows.reduce((sum, r) => sum + (parseFloat(r.amount) || 0), 0);
  const travelKmTotal = travelRows.reduce((sum, r) => sum + (parseFloat(r.kilometers) || 0), 0);

  const updateTravelRow = (rowId: string, key: keyof Omit<TravelRow, "id">, val: string) => {
    setTravelRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [key]: val } : r)));
  };

  const updateExpenseRow = (rowId: string, key: keyof Omit<ExpenseRow, "id">, val: string) => {
    setExpenseRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [key]: val } : r)));
  };

  const removeRow = (rowId: string) => {
    if (kind === "travel") {
      setTravelRows((prev) => prev.filter((r) => r.id !== rowId));
    } else {
      setExpenseRows((prev) => prev.filter((r) => r.id !== rowId));
    }
    setReceipts((prev) => {
      const copy = { ...prev };
      delete copy[rowId];
      return copy;
    });
  };

  const resetDraft = () => {
    setTravelRows([emptyTravelRow()]);
    setExpenseRows([emptyExpenseRow()]);
    setReceipts({});
    setEditId(null);
    setRevisionNote("");
    setSubmittedRef(undefined);
    if (window.location.search) window.history.replaceState(null, "", `/work/reimbursement/${kind}`);
    localStorage.removeItem(draftKey);
    toast("Draft cleared");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      const isExpense = kind !== "travel";
      const projectSummary = isExpense
        ? expenseRows.map((r) => r.project).filter(Boolean).join(", ")
        : travelRows.map((r) => r.site_name).filter(Boolean).join(", ");
      const claimTitle = `${meta.title}${projectSummary ? ` — ${projectSummary.slice(0, 80)}` : ""}`;

      fd.append(
        "data",
        JSON.stringify({
          form_type: "travel",
          title: claimTitle,
          project_name: projectSummary.slice(0, 140),
          total_amount: isExpense ? expenseTotal : 0,
          payload: {
            reimbursementType: kind,
            applicantName: isExpense
              ? (applicants.length > 0 ? applicants.join(", ") : user?.name || "")
              : applicantName || user?.name || "",
            ...(isExpense
              ? { applicants, foodRows: expenseRows }
              : { travelRows, totalKm: travelKmTotal }),
          },
        })
      );

      if (isExpense) {
        expenseRows.forEach((r, idx) => {
          const file = receipts[r.id];
          if (file) fd.append(`attachment_${idx}`, file);
        });
      }

      const url = editId ? `/api/forms/${editId}` : "/api/forms";
      const method = editId ? "PATCH" : "POST";
      const res = await fetch(url, { method, body: fd });
      const data = (await res.json().catch(() => ({}))) as { error?: string; ref_no?: string; submission?: { ref_no: string } };
      if (!res.ok) {
        toast(data.error || "Could not submit claim");
        return;
      }
      const ref = data.ref_no || data.submission?.ref_no;
      setSubmittedRef(ref);
      setEditId(null);
      setRevisionNote("");
      setRefresh((n) => n + 1);
      localStorage.removeItem(draftKey);
      window.dispatchEvent(new Event("sangath:refresh-notifs"));
      if (window.location.search) window.history.replaceState(null, "", `/work/reimbursement/${kind}`);
      playConfirmationTone();
      toast(editId ? `Resubmitted ${ref || "claim"}` : `Submitted ${ref || "claim"}`);
    } catch {
      toast("Network error — could not submit claim");
    } finally {
      setSubmitting(false);
    }
  };

  const displayApplicant =
    kind !== "travel"
      ? (applicants.length > 0 ? applicants.join(", ") : user?.name || "")
      : applicantName || user?.name || "";
  const paddedTravelRows = [
    ...travelRows,
    ...Array.from({ length: Math.max(0, 9 - travelRows.length) }, () => null),
  ];
  const paddedExpenseRows = [
    ...expenseRows,
    ...Array.from({ length: Math.max(0, 8 - expenseRows.length) }, () => null),
  ];

  return (
    <FormWorkspace
      formType="travel"
      title={meta.title}
      backHref="/work/reimbursement"
      refNo={submittedRef}
      customPrint
      onResetDraft={resetDraft}
      onNewSubmission={resetDraft}
      refreshTrigger={refresh}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="stack-lg no-print">
        {revisionNote && (
          <div className="banner" style={{ borderColor: "var(--danger)", color: "var(--danger)" }}>
            <span><strong>Revision requested:</strong> {revisionNote}</span>
          </div>
        )}

        <div className="row" style={{ alignItems: "flex-start" }}>
          {kind === "travel" ? (
            <label className="field" style={{ minWidth: 280 }}>
              <span className="field-label">{meta.boughtBy}</span>
              <input
                required
                className="input-box"
                value={applicantName}
                onChange={(e) => setApplicantName(e.target.value)}
              />
            </label>
          ) : (
            <div className="stack-xs" style={{ minWidth: 320, maxWidth: 440, flex: "0 1 420px" }}>
              <EmployeePicker
                label={meta.boughtBy}
                value={picker}
                onChange={addApplicant}
                allowCustom
                onAddCustom={addCustomApplicant}
                placeholder="Select colleagues or type name + Enter..."
              />
              {applicants.length > 0 && (
                <div className="row" style={{ gap: 6 }}>
                  {applicants.map((name) => (
                    <span
                      key={name}
                      className="badge"
                      style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 8px" }}
                    >
                      <span>{name}</span>
                      <button
                        type="button"
                        onClick={() => setApplicants((prev) => prev.filter((x) => x !== name))}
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
          )}
        </div>

        <div className="stack-md">
          {kind === "travel" ? (
            <>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Site Name</th>
                      <th>Location</th>
                      <th>Date</th>
                      <th>Mode of Transport</th>
                      <th className="num">Kilometers</th>
                      <th>Team Leader</th>
                      <th>Approved by Chief Accountant</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {travelRows.map((r) => (
                      <tr key={r.id} className="row-enter">
                        <td>
                          <input
                            required
                            className="input-box"
                            style={{ minWidth: 140 }}
                            value={r.site_name}
                            onChange={(e) => updateTravelRow(r.id, "site_name", e.target.value)}
                            placeholder="e.g. Civic Pavilion"
                          />
                        </td>
                        <td>
                          <input
                            required
                            className="input-box"
                            style={{ minWidth: 120 }}
                            value={r.location}
                            onChange={(e) => updateTravelRow(r.id, "location", e.target.value)}
                            placeholder="Ahmedabad"
                          />
                        </td>
                        <td style={{ minWidth: 162, whiteSpace: "nowrap" }}>
                          <DatePicker value={r.date} onChange={(v) => updateTravelRow(r.id, "date", v)} />
                        </td>
                        <td style={{ minWidth: 150 }}>
                          <Select
                            value={r.mode}
                            onChange={(v) => updateTravelRow(r.id, "mode", v)}
                            options={TRANSPORT_MODES.map((m) => ({ value: m, label: m }))}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            required
                            className="input-box num"
                            style={{ minWidth: 86 }}
                            value={r.kilometers}
                            onChange={(e) => updateTravelRow(r.id, "kilometers", e.target.value)}
                            placeholder="0"
                          />
                        </td>
                        <td>
                          <StaffNameInput
                            style={{ minWidth: 130 }}
                            value={r.team_leader}
                            onChange={(val) => updateTravelRow(r.id, "team_leader", val)}
                            placeholder="Authorised by"
                          />
                        </td>
                        <td>
                          <StaffNameInput
                            style={{ minWidth: 130 }}
                            value={r.chief_accountant}
                            onChange={(val) => updateTravelRow(r.id, "chief_accountant", val)}
                            placeholder="Chief Accountant"
                          />
                        </td>
                        <td>
                          {travelRows.length > 1 && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon"
                              onClick={() => removeRow(r.id)}
                              aria-label="Remove row"
                            >
                              <Trash2 size={14} strokeWidth={1.65} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="row-between">
                <button
                  type="button"
                  className="btn btn-hairline btn-sm"
                  onClick={() => setTravelRows((prev) => [...prev, emptyTravelRow()])}
                >
                  <Plus size={14} strokeWidth={1.65} /> Add Row
                </button>
                <div className="row" style={{ gap: 20 }}>
                  <div>
                    <div className="tabular muted text-xs">Total Distance</div>
                    <div className="tabular" style={{ fontSize: "1.35rem", fontWeight: 500 }}>
                      {travelKmTotal.toFixed(1)} km
                    </div>
                  </div>
                  <AccentButton type="submit" loading={submitting}>
                    {submitting ? "Submitting..." : editId ? "Resubmit Claim" : "Submit Claim"}
                  </AccentButton>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Project</th>
                      <th>Team Lead</th>
                      <th>Purpose / Note</th>
                      <th className="num">Amount (INR)</th>
                      <th>PDF of Bill</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {expenseRows.map((r) => (
                      <tr key={r.id} className="row-enter">
                        <td style={{ minWidth: 162, whiteSpace: "nowrap" }}>
                          <DatePicker value={r.date} onChange={(v) => updateExpenseRow(r.id, "date", v)} />
                        </td>
                        <td>
                          <input
                            required
                            className="input-box"
                            style={{ minWidth: 150 }}
                            value={r.project}
                            onChange={(e) => updateExpenseRow(r.id, "project", e.target.value)}
                            placeholder="Project name"
                          />
                        </td>
                        <td>
                          <StaffNameInput
                            required
                            style={{ minWidth: 140 }}
                            value={r.team_lead}
                            onChange={(val) => updateExpenseRow(r.id, "team_lead", val)}
                            placeholder="Team Lead name"
                          />
                        </td>
                        <td>
                          <input
                            className="input-box"
                            style={{ minWidth: 150 }}
                            value={r.purpose}
                            onChange={(e) => updateExpenseRow(r.id, "purpose", e.target.value)}
                            placeholder={meta.purposePlaceholder}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            className="input-box num"
                            style={{ minWidth: 96 }}
                            value={r.amount}
                            onChange={(e) => updateExpenseRow(r.id, "amount", e.target.value)}
                            placeholder="0"
                          />
                        </td>
                        <td>
                          <label
                            className="btn btn-hairline btn-sm"
                            style={{ cursor: "pointer", borderColor: receipts[r.id] ? "var(--ink)" : undefined }}
                            data-tip={receipts[r.id] ? receipts[r.id]!.name : "Attach PDF of bill"}
                          >
                            <span>{receipts[r.id] ? receipts[r.id]!.name.slice(0, 12) : "PDF / Bill"}</span>
                            <input
                              type="file"
                              accept=".pdf,image/*"
                              hidden
                              onChange={(e) => setReceipts((prev) => ({ ...prev, [r.id]: e.target.files?.[0] || null }))}
                            />
                          </label>
                        </td>
                        <td>
                          {expenseRows.length > 1 && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon"
                              onClick={() => removeRow(r.id)}
                              aria-label="Remove row"
                            >
                              <Trash2 size={14} strokeWidth={1.65} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="row-between">
                <button
                  type="button"
                  className="btn btn-hairline btn-sm"
                  onClick={() => setExpenseRows((prev) => [...prev, emptyExpenseRow()])}
                >
                  <Plus size={14} strokeWidth={1.65} /> Add Row
                </button>
                <div className="row" style={{ gap: 20 }}>
                  <div>
                    <div className="tabular muted text-xs">Total</div>
                    <div className="tabular" style={{ fontSize: "1.35rem", fontWeight: 500 }}>
                      {formatCurrency(expenseTotal)}
                    </div>
                  </div>
                  <AccentButton type="submit" loading={submitting}>
                    {submitting ? "Submitting..." : editId ? "Resubmit Claim" : "Submit Claim"}
                  </AccentButton>
                </div>
              </div>
            </>
          )}
        </div>
      </form>

      {/* Official VSS A4 Landscape Print Sheet */}
      <VssPrintSheet landscape>
        <div className="vss-sheet-head">
          <div className="vss-sheet-firm">VASTUSHILPA SANGATH LLP</div>
          <div className="vss-sheet-title">{meta.printTitle}</div>
        </div>

        <div style={{ marginBottom: 14, fontSize: "9.5pt" }}>
          <strong>NAME OF APPLICANT :</strong> {displayApplicant}
        </div>

        {kind === "travel" ? (
          <>
            <table className="vss-red-table">
              <thead>
                <tr>
                  <th style={{ width: "17%" }}>SITE NAME</th>
                  <th style={{ width: "14%" }}>LOCATION</th>
                  <th style={{ width: "13%" }}>DATE<br />(YY/MM/DD)</th>
                  <th style={{ width: "15%" }}>MODE OF<br />TRANSPORT</th>
                  <th style={{ width: "11%" }}>KILOMETERS</th>
                  <th style={{ width: "15%" }}>AUTHORISED BY<br />TEAM LEADER</th>
                  <th style={{ width: "15%" }}>CHIEF<br />ACCOUNTANT</th>
                </tr>
              </thead>
              <tbody>
                {paddedTravelRows.map((r, i) => (
                  <tr key={r ? r.id : `blank-${i}`}>
                    <td>{r?.site_name || ""}</td>
                    <td>{r?.location || ""}</td>
                    <td style={{ textAlign: "center" }}>{r ? formatYyMmDd(r.date) : ""}</td>
                    <td style={{ textAlign: "center" }}>{r?.mode || ""}</td>
                    <td style={{ textAlign: "right" }}>{r?.kilometers || ""}</td>
                    <td style={{ textAlign: "center" }}>{r?.team_leader || ""}</td>
                    <td style={{ textAlign: "center" }}>{r?.chief_accountant || ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <p style={{ marginTop: 18, fontSize: "8.5pt", lineHeight: 1.5, textAlign: "center" }}>
              Note : The compensation for the travel shall be in line with the rules and rates prescribed by VSS LLP, which
              are subject to change and adjustment. It is also to be noted that the rates for compensation for a four wheeler
              and two wheeler differ. For further information please contact the accounts department.
            </p>
          </>
        ) : (
          <table className="vss-red-table">
            <thead>
              <tr>
                <th style={{ width: "13%" }}>DATE<br />(YY/MM/DD)</th>
                <th style={{ width: "22%" }}>PROJECT</th>
                <th style={{ width: "17%" }}>TEAM LEAD</th>
                <th style={{ width: "18%" }}>AUTHORISED BY</th>
                <th style={{ width: "16%" }}>BILL / PURPOSE</th>
                <th style={{ width: "14%" }}>AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              {paddedExpenseRows.map((r, i) => (
                <tr key={r ? r.id : `fblank-${i}`}>
                  <td style={{ textAlign: "center" }}>{r ? formatYyMmDd(r.date) : ""}</td>
                  <td>{r?.project || ""}</td>
                  <td>{r?.team_lead || ""}</td>
                  <td>{r?.team_lead || ""}</td>
                  <td>{r ? (receipts[r.id]?.name || r.purpose || "") : ""}</td>
                  <td style={{ textAlign: "right" }}>{r?.amount ? formatCurrency(parseFloat(r.amount) || 0) : ""}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={5} style={{ textAlign: "right", fontWeight: 600 }}>TOTAL</td>
                <td style={{ textAlign: "right", fontWeight: 600 }}>{formatCurrency(expenseTotal)}</td>
              </tr>
            </tbody>
          </table>
        )}
      </VssPrintSheet>
    </FormWorkspace>
  );
}
