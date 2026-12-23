"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, Lock, Plus, Printer, Trash2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { FloodButton } from "@/components/ui/Button";
import { BackLink } from "@/components/ui/BackLink";
import { DatePicker } from "@/components/ui/DatePicker";
import { Drawer } from "@/components/ui/Drawer";
import { AutoGrowTextarea, Checkbox, Select } from "@/components/ui/Inputs";
import { PrintHeader, PrintSignoff } from "@/components/ui/PrintHeader";
import { SectionNav, WORK_LINKS } from "@/components/features/SectionNav";
import { playConfirmationTone } from "@/lib/audio";
import { formatDate } from "@/lib/format";

interface TransmittalDrawing {
  code: string;
  title: string;
  revision: string;
  copies: number;
}

interface TransmittalRow {
  id: number;
  transmittal_id: string;
  project_name: string;
  recipient_name: string;
  recipient_firm: string;
  issue_date: string;
  purpose: string;
  direction: "outgoing" | "incoming";
  drawings: TransmittalDrawing[];
  notes: string;
}

interface RefFile {
  id: number;
  title: string;
  category: string;
}

export default function TransmittalsPage() {
  const { user, openSignIn } = useAuth();
  const { toast } = useToast();
  const [list, setList] = useState<TransmittalRow[]>([]);
  const [refFiles, setRefFiles] = useState<RefFile[]>([]);
  const [selected, setSelected] = useState<TransmittalRow | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [projectName, setProjectName] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientFirm, setRecipientFirm] = useState("");
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [purpose, setPurpose] = useState("For Approval");
  const [direction, setDirection] = useState<"outgoing" | "incoming">("outgoing");
  const [notes, setNotes] = useState("");
  const [drawings, setDrawings] = useState<TransmittalDrawing[]>([
    { code: "A-101", title: "Ground Floor Plan", revision: "R0", copies: 2 },
  ]);
  const [linkedIds, setLinkedIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [sortBy, setSortBy] = useState<"transmittal_id" | "project_name" | "issue_date">("issue_date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(col);
      setSortDir(col === "issue_date" ? "desc" : "asc");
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

  const sortedList = [...list].sort((a, b) => {
    const av = String(a[sortBy] || "");
    const bv = String(b[sortBy] || "");
    return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
  });

  const load = useCallback(async () => {
    if (!user) return;
    const [tRes, fRef, fLw] = await Promise.all([
      fetch("/api/transmittals", { cache: "no-store" }),
      fetch("/api/files?category=reference", { cache: "no-store" }),
      fetch("/api/files?category=lineweight", { cache: "no-store" }),
    ]);
    if (tRes.ok) {
      setList(((await tRes.json()) as { transmittals: TransmittalRow[] }).transmittals || []);
    }
    const r1 = fRef.ok ? ((await fRef.json()) as { files: RefFile[] }).files || [] : [];
    const r2 = fLw.ok ? ((await fLw.json()) as { files: RefFile[] }).files || [] : [];
    setRefFiles([...r1, ...r2]);
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/transmittals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_name: projectName,
          recipient_name: recipientName,
          recipient_firm: recipientFirm,
          issue_date: issueDate,
          purpose,
          direction,
          drawings,
          linked_file_ids: linkedIds,
          notes,
        }),
      });
      const data = (await res.json()) as { error?: string; transmittal_id?: string };
      if (!res.ok) {
        toast(data.error || "Could not issue transmittal");
        return;
      }
      playConfirmationTone();
      toast(`Issued ${data.transmittal_id}`);
      setCreateOpen(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="container page-section">
        <BackLink fallbackHref="/forms" />
        <div className="page-header">
          <h1 className="page-title">Transmittals</h1>
        </div>
        <SectionNav links={WORK_LINKS} />
        <div className="access-gate">
          <div className="row" style={{ marginBottom: 10 }}>
            <Lock size={18} strokeWidth={1.65} />
            <h2>Employee Access Required</h2>
          </div>
          <p className="secondary text-sm" style={{ marginBottom: 16 }}>
            Sign in with your studio email to issue transmittals and print cover sheets.
          </p>
          <FloodButton size="sm" onClick={openSignIn}>Sign In</FloodButton>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-section">
      {selected && (
        <PrintHeader
          docTitle={`Transmittal — ${selected.project_name}`}
          refNo={selected.transmittal_id}
          date={formatDate(selected.issue_date)}
          submittedBy={user.name}
        />
      )}

      <BackLink fallbackHref="/forms" />
      <div className="page-header no-print">
        <h1 className="page-title">Transmittals</h1>
        <FloodButton size="sm" onClick={() => setCreateOpen(true)}>
          <Plus size={15} strokeWidth={1.65} /> Issue Transmittal
        </FloodButton>
      </div>

      <SectionNav links={WORK_LINKS} />

      {selected && (
        <section className="card stack-md" style={{ marginBottom: 28, padding: 24 }}>
          <div className="row-between">
            <div>
              <div className="tabular muted text-xs">{selected.transmittal_id} · {selected.direction}</div>
              <h2 style={{ fontSize: "1.25rem", fontWeight: 400 }}>{selected.project_name}</h2>
              <div className="secondary text-sm">
                To: {selected.recipient_name}{selected.recipient_firm ? ` (${selected.recipient_firm})` : ""} · {selected.purpose}
              </div>
            </div>
            <div className="row no-print">
              <button type="button" className="btn btn-ink btn-sm" onClick={() => window.print()}>
                <Printer size={14} strokeWidth={1.65} /> Print Cover Sheet
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>Close</button>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Sheet</th>
                  <th>Title</th>
                  <th>Rev.</th>
                  <th className="num">Copies</th>
                </tr>
              </thead>
              <tbody>
                {selected.drawings.map((d, i) => (
                  <tr key={i}>
                    <td>{d.code}</td>
                    <td className="cell-sans">{d.title}</td>
                    <td>{d.revision}</td>
                    <td className="num">{d.copies}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {selected.notes && <p className="secondary text-sm"><strong>Notes:</strong> {selected.notes}</p>}
          <PrintSignoff labels={["Issued By", "Checked By", "Received By"]} />
        </section>
      )}

      <div className="table-wrap no-print">
        <table className="data-table">
          <thead>
            <tr>
              <th><button type="button" className="sort-th" onClick={() => toggleSort("transmittal_id")}>ID <SortIcon col="transmittal_id" /></button></th>
              <th><button type="button" className="sort-th" onClick={() => toggleSort("project_name")}>Project <SortIcon col="project_name" /></button></th>
              <th>Recipient</th>
              <th>Purpose</th>
              <th><button type="button" className="sort-th" onClick={() => toggleSort("issue_date")}>Date <SortIcon col="issue_date" /></button></th>
              <th className="num">Sheets</th>
              <th className="num" aria-label="Action" />
            </tr>
          </thead>
          <tbody>
            {sortedList.length === 0 && (
              <tr>
                <td colSpan={7} className="muted">No transmittals logged yet.</td>
              </tr>
            )}
            {sortedList.map((t) => (
              <tr key={t.id}>
                <td>{t.transmittal_id}</td>
                <td className="cell-sans" style={{ fontWeight: 500 }}>{t.project_name}</td>
                <td className="cell-sans">{t.recipient_name}</td>
                <td className="cell-sans">{t.purpose}</td>
                <td className="muted">{formatDate(t.issue_date)}</td>
                <td className="num">{t.drawings.length}</td>
                <td className="num">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelected(t)}>
                    Open / Print
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Drawer open={createOpen} onClose={() => setCreateOpen(false)} title="Issue Transmittal">
        <form onSubmit={(e) => void handleCreate(e)} className="stack-md">
          <label className="field">
            <span className="field-label">Project Name</span>
            <input required className="input-box" value={projectName} onChange={(e) => setProjectName(e.target.value)} />
          </label>
          <div className="grid-2">
            <label className="field">
              <span className="field-label">Recipient Name</span>
              <input required className="input-box" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">Firm</span>
              <input className="input-box" value={recipientFirm} onChange={(e) => setRecipientFirm(e.target.value)} />
            </label>
            <DatePicker label="Issue Date" value={issueDate} onChange={setIssueDate} />
            <Select
              label="Purpose"
              value={purpose}
              onChange={setPurpose}
              options={["For Information", "For Approval", "Tender", "GFC"].map((v) => ({ value: v, label: v }))}
            />
          </div>
          <Select
            label="Direction"
            value={direction}
            onChange={(v) => setDirection(v as "outgoing" | "incoming")}
            options={[
              { value: "outgoing", label: "Outgoing" },
              { value: "incoming", label: "Incoming" },
            ]}
          />

          <div className="stack-sm">
            <div className="row-between">
              <span className="field-label">Sheets</span>
              <button
                type="button"
                className="btn btn-hairline btn-sm"
                onClick={() => setDrawings((prev) => [...prev, { code: "", title: "", revision: "R0", copies: 1 }])}
              >
                <Plus size={12} strokeWidth={1.65} /> Add Row
              </button>
            </div>
            {drawings.map((d, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "80px 1fr 56px 52px 30px", gap: 6, alignItems: "center" }}>
                <input className="input-box tabular" placeholder="A-101" value={d.code} onChange={(e) => setDrawings((p) => p.map((x, idx) => (idx === i ? { ...x, code: e.target.value } : x)))} />
                <input className="input-box" placeholder="Title" value={d.title} onChange={(e) => setDrawings((p) => p.map((x, idx) => (idx === i ? { ...x, title: e.target.value } : x)))} />
                <input className="input-box tabular" placeholder="R0" value={d.revision} onChange={(e) => setDrawings((p) => p.map((x, idx) => (idx === i ? { ...x, revision: e.target.value } : x)))} />
                <input type="number" min={1} className="input-box tabular" value={d.copies} onChange={(e) => setDrawings((p) => p.map((x, idx) => (idx === i ? { ...x, copies: Number(e.target.value) } : x)))} />
                {drawings.length > 1 && (
                  <button type="button" className="btn btn-ghost btn-icon" onClick={() => setDrawings((p) => p.filter((_, idx) => idx !== i))} aria-label="Remove row">
                    <Trash2 size={13} strokeWidth={1.65} />
                  </button>
                )}
              </div>
            ))}
          </div>

          {refFiles.length > 0 && (
            <div className="stack-sm">
              <span className="field-label">Link Reference Files</span>
              {refFiles.map((rf) => (
                <Checkbox
                  key={rf.id}
                  checked={linkedIds.includes(rf.id)}
                  onChange={(checked) =>
                    setLinkedIds((prev) => (checked ? [...prev, rf.id] : prev.filter((x) => x !== rf.id)))
                  }
                  label={rf.title}
                />
              ))}
            </div>
          )}

          <AutoGrowTextarea label="Notes" rows={2} value={notes} onChange={setNotes} />

          <div className="row" style={{ justifyContent: "flex-end" }}>
            <FloodButton type="submit" loading={saving}>
              {saving ? "Issuing..." : "Create Transmittal"}
            </FloodButton>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
