"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Lock, Plus, Search } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { FloodButton } from "@/components/ui/Button";
import { BackLink } from "@/components/ui/BackLink";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Inputs";
import { SectionNav, WORK_LINKS } from "@/components/features/SectionNav";
import { playConfirmationTone } from "@/lib/audio";
import { formatDate } from "@/lib/format";

interface DrawingRow {
  id: number;
  project_name: string;
  code: string;
  title: string;
  discipline: string;
  revision: string;
  status: string;
  last_issued_at: string | null;
  reserved_by_name: string | null;
}

const DISCIPLINES = ["All", "Architectural", "Structural", "MEP", "Landscape"];

export default function DrawingsPage() {
  const { user, openSignIn } = useAuth();
  const { toast } = useToast();
  const [drawings, setDrawings] = useState<DrawingRow[]>([]);
  const [projects, setProjects] = useState<string[]>([]);
  const [projectFilter, setProjectFilter] = useState("");
  const [discFilter, setDiscFilter] = useState("All");
  const [q, setQ] = useState("");
  const [reserveOpen, setReserveOpen] = useState(false);

  const [rProject, setRProject] = useState("");
  const [rDiscipline, setRDiscipline] = useState("Architectural");
  const [rTitle, setRTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [sortBy, setSortBy] = useState<"code" | "project_name" | "title" | "last_issued_at">("code");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(col);
      setSortDir("asc");
    }
  };

  const sortedDrawings = [...drawings].sort((a, b) => {
    const av = String(a[sortBy] || "");
    const bv = String(b[sortBy] || "");
    return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
  });

  const SortIcon = ({ col }: { col: typeof sortBy }) =>
    sortBy !== col ? <ArrowUpDown size={12} strokeWidth={1.65} className="muted" /> : sortDir === "asc" ? <ArrowUp size={12} strokeWidth={1.65} /> : <ArrowDown size={12} strokeWidth={1.65} />;

  const load = useCallback(async () => {
    if (!user) return;
    const qs = new URLSearchParams();
    if (projectFilter) qs.set("project", projectFilter);
    if (discFilter !== "All") qs.set("discipline", discFilter);
    if (q.trim()) qs.set("q", q.trim());
    const res = await fetch(`/api/drawings?${qs.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { drawings: DrawingRow[]; projects: string[] };
      setDrawings(data.drawings || []);
      setProjects(data.projects || []);
      if (data.projects?.length && !rProject) setRProject(data.projects[0]);
    }
  }, [user, projectFilter, discFilter, q, rProject]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 120);
    return () => window.clearTimeout(t);
  }, [load]);

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/drawings/reserve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_name: rProject,
          discipline: rDiscipline,
          title: rTitle || "Untitled Sheet (Reserved)",
        }),
      });
      const data = (await res.json()) as { error?: string; code?: string };
      if (!res.ok) {
        toast(data.error || "Could not reserve number");
        return;
      }
      playConfirmationTone();
      toast(`Reserved ${data.code}`);
      setReserveOpen(false);
      setRTitle("");
      void load();
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="container page-section">
        <BackLink fallbackHref="/forms" />
        <div className="page-header">
          <h1 className="page-title">Drawing Register</h1>
        </div>
        <SectionNav links={WORK_LINKS} />
        <div className="access-gate">
          <div className="row" style={{ marginBottom: 10 }}>
            <Lock size={18} strokeWidth={1.65} />
            <h2>Employee Access Required</h2>
          </div>
          <p className="secondary text-sm" style={{ marginBottom: 16 }}>
            Sign in with your studio email to browse or reserve sheet numbers.
          </p>
          <FloodButton size="sm" onClick={openSignIn}>Sign In</FloodButton>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-section">
      <BackLink fallbackHref="/forms" />
      <div className="page-header">
        <h1 className="page-title">Drawing Register</h1>
        <FloodButton size="sm" onClick={() => setReserveOpen(true)}>
          <Plus size={15} strokeWidth={1.65} /> Reserve Number
        </FloodButton>
      </div>
      <SectionNav links={WORK_LINKS} />

      <div className="section-head">
        <div className="filter-bar">
          {DISCIPLINES.map((d) => (
            <button
              key={d}
              type="button"
              className={`filter-chip ${discFilter === d ? "active" : ""}`}
              onClick={() => setDiscFilter(d)}
            >
              {d}
            </button>
          ))}
        </div>
        <div className="row">
          <div style={{ width: 190 }}>
            <Select
              value={projectFilter}
              onChange={setProjectFilter}
              options={[
                { value: "", label: "All Projects" },
                ...projects.map((p) => ({ value: p, label: p })),
              ]}
            />
          </div>
          <div className="input-search-wrap">
            <Search size={14} strokeWidth={1.65} className="input-search-icon" />
            <input
              className="input-box"
              style={{ width: 190 }}
              placeholder="Search code or title..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th><button type="button" className="sort-th" onClick={() => toggleSort("code")}>Code <SortIcon col="code" /></button></th>
              <th><button type="button" className="sort-th" onClick={() => toggleSort("project_name")}>Project <SortIcon col="project_name" /></button></th>
              <th><button type="button" className="sort-th" onClick={() => toggleSort("title")}>Sheet Title <SortIcon col="title" /></button></th>
              <th>Discipline</th>
              <th>Rev.</th>
              <th>Status</th>
              <th>Reserved By</th>
              <th><button type="button" className="sort-th" onClick={() => toggleSort("last_issued_at")}>Issued <SortIcon col="last_issued_at" /></button></th>
            </tr>
          </thead>
          <tbody>
            {sortedDrawings.length === 0 && (
              <tr>
                <td colSpan={8} className="muted">No drawings found.</td>
              </tr>
            )}
            {sortedDrawings.map((d) => (
              <tr key={d.id}>
                <td style={{ fontWeight: 500 }}>{d.code}</td>
                <td className="cell-sans">{d.project_name}</td>
                <td className="cell-sans">{d.title}</td>
                <td className="cell-sans">{d.discipline}</td>
                <td className="muted">{d.revision}</td>
                <td><span className={`badge ${d.status === "Reserved" ? "badge-accent" : ""}`}>{d.status}</span></td>
                <td className="cell-sans muted">{d.reserved_by_name || "—"}</td>
                <td className="muted">{formatDate(d.last_issued_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={reserveOpen} onClose={() => setReserveOpen(false)} title="Reserve Next Sheet Number">
        <form onSubmit={(e) => void handleReserve(e)} className="stack-md">
          <label className="field">
            <span className="field-label">Project Name</span>
            <input required className="input-underline" value={rProject} onChange={(e) => setRProject(e.target.value)} list="project-list" />
            <datalist id="project-list">
              {projects.map((p) => <option key={p} value={p} />)}
            </datalist>
          </label>
          <Select
            label="Discipline"
            value={rDiscipline}
            onChange={setRDiscipline}
            options={[
              { value: "Architectural", label: "Architectural (A-xxx)" },
              { value: "Structural", label: "Structural (S-xxx)" },
              { value: "MEP", label: "MEP (M-xxx)" },
              { value: "Landscape", label: "Landscape (L-xxx)" },
            ]}
          />
          <label className="field">
            <span className="field-label">Working Sheet Title</span>
            <input required className="input-box" value={rTitle} onChange={(e) => setRTitle(e.target.value)} placeholder="Reflected Ceiling Plan" />
          </label>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <FloodButton type="submit" loading={saving}>
              {saving ? "Reserving..." : "Reserve"}
            </FloodButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
