"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Download, Lock, Pin, Plus, Printer, Trash2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Tabs } from "@/components/ui/Tabs";
import { Modal } from "@/components/ui/Modal";
import { DocumentViewer, type DocumentViewerTarget } from "@/components/ui/DocumentViewer";
import { ImageViewer, ViewerImage } from "@/components/ui/ImageViewer";
import { AccentButton, FloodButton, HoldToConfirmButton } from "@/components/ui/Button";
import { AutoGrowTextarea, Dropzone, Select, Switch } from "@/components/ui/Inputs";
import { DatePicker } from "@/components/ui/DatePicker";
import { SubmissionDetailView } from "@/components/features/SubmissionDetailView";
import { invalidateDirectoryCache } from "@/components/ui/EmployeePicker";
import {
  FILE_CATEGORY_LABELS,
  formatBytes,
  formatCurrency,
  formatDate,
  formatDateTime,
  statusBadgeClass,
  todayLocalIso,
} from "@/lib/format";

interface Submission {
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

interface Announcement {
  id: number;
  title: string;
  body: string;
  category: string;
  pinned: number;
  visibility: "public" | "employee";
}

interface FileRow {
  id: number;
  title: string;
  original_name?: string;
  category: string;
  version: string;
  visibility: "guest" | "employee";
  size_bytes: number;
  is_current: number;
}

interface RoomRow {
  id: number;
  name: string;
  capacity: number;
  equipment: string;
}

interface UserRow {
  id: number;
  email: string;
  name: string;
  designation: string;
  role: "employee" | "admin";
  active: number;
  last_seen_at: string | null;
}

interface ActivityRow {
  id: number;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
  created_at: string;
}

interface TenderRow {
  id: number;
  tender_ref: string;
  project_name: string;
  title: string;
  due_date: string;
  estimated_value: number;
  vendor_name: string;
  status: "Draft" | "Floating" | "Evaluation" | "Awarded" | "Closed";
  notes: string;
}

const PAGE_SLUGS = [
  { value: "readme", label: "Portal Readme" },
  { value: "onboarding-intern", label: "Onboarding — Intern Track" },
  { value: "onboarding-staff", label: "Onboarding — Staff Track" },
  { value: "handbook", label: "Employee Handbook" },
  { value: "internship-format", label: "Internship Format" },
];

export default function AdminPage() {
  const { role, openSignIn } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState("claims");

  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [inspectSub, setInspectSub] = useState<Submission | null>(null);
  const [nextStatus, setNextStatus] = useState("under_review");
  const [revNote, setRevNote] = useState("");
  const [subFilter, setSubFilter] = useState("");
  const [savingDecision, setSavingDecision] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(-1);
  const [docViewerTarget, setDocViewerTarget] = useState<DocumentViewerTarget | null>(null);
  const [subSortBy, setSubSortBy] = useState<"ref_no" | "title" | "author_name">("ref_no");
  const [subSortDir, setSubSortDir] = useState<"asc" | "desc">("desc");

  const [notices, setNotices] = useState<Announcement[]>([]);
  const [nTitle, setNTitle] = useState("");
  const [nBody, setNBody] = useState("");
  const [nCat, setNCat] = useState("Studio Notice");
  const [nVis, setNVis] = useState<"public" | "employee">("public");
  const [nPinned, setNPinned] = useState(false);

  const [editSlug, setEditSlug] = useState("readme");
  const [pageTitle, setPageTitle] = useState("");
  const [pageContent, setPageContent] = useState("");
  const [pageVer, setPageVer] = useState("1.0");
  const [pageVis, setPageVis] = useState<"guest" | "employee">("guest");

  const [files, setFiles] = useState<FileRow[]>([]);
  const [fFile, setFFile] = useState<File | null>(null);
  const [fTitle, setFTitle] = useState("");
  const [fDesc, setFDesc] = useState("");
  const [fCat, setFCat] = useState("standard");
  const [fSub, setFSub] = useState("");
  const [fVer, setFVer] = useState("1.0");
  const [fVis, setFVis] = useState<"guest" | "employee">("employee");
  const [fSupersede, setFSupersede] = useState("");

  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [rmName, setRmName] = useState("");
  const [rmCap, setRmCap] = useState(8);
  const [rmEquip, setRmEquip] = useState("");

  const [users, setUsers] = useState<UserRow[]>([]);
  const [uEmail, setUEmail] = useState("");
  const [uName, setUName] = useState("");
  const [uDesig, setUDesig] = useState("");
  const [uRole, setURole] = useState<"employee" | "admin">("employee");
  const [uPassword, setUPassword] = useState("");

  const [logs, setLogs] = useState<ActivityRow[]>([]);
  const [guestDownloads, setGuestDownloads] = useState(true);
  const [guestSoftware, setGuestSoftware] = useState(true);

  const [tenders, setTenders] = useState<TenderRow[]>([]);
  const [tProject, setTProject] = useState("");
  const [tTitle, setTTitle] = useState("");
  const [tDue, setTDue] = useState(() => todayLocalIso());
  const [tValue, setTValue] = useState("");
  const [tVendor, setTVendor] = useState("");
  const [tStatus, setTStatus] = useState<TenderRow["status"]>("Floating");
  const [tNotes, setTNotes] = useState("");

  const loadTab = useCallback(async () => {
    if (role !== "admin") return;
    if (tab === "claims" || tab === "reports" || tab === "moms") {
      const qs = new URLSearchParams({ all: "1" });
      if (subFilter && tab !== "moms") qs.set("status", subFilter);
      const r = await fetch(`/api/forms?${qs.toString()}`, { cache: "no-store" });
      if (r.ok) setSubmissions(((await r.json()) as { submissions: Submission[] }).submissions || []);
    } else if (tab === "notices") {
      const r = await fetch("/api/announcements?archived=1", { cache: "no-store" });
      if (r.ok) setNotices(((await r.json()) as { announcements: Announcement[] }).announcements || []);
    } else if (tab === "files") {
      const r = await fetch("/api/files?history=1", { cache: "no-store" });
      if (r.ok) setFiles(((await r.json()) as { files: FileRow[] }).files || []);
    } else if (tab === "rooms") {
      const r = await fetch("/api/rooms", { cache: "no-store" });
      if (r.ok) setRooms(((await r.json()) as { rooms: RoomRow[] }).rooms || []);
    } else if (tab === "users") {
      const [uRes, sRes] = await Promise.all([
        fetch("/api/admin/users", { cache: "no-store" }),
        fetch("/api/admin/settings", { cache: "no-store" }),
      ]);
      if (uRes.ok) setUsers(((await uRes.json()) as { users: UserRow[] }).users || []);
      if (sRes.ok) {
        const sData = (await sRes.json()) as { settings?: Record<string, string> };
        setGuestDownloads(sData.settings?.guest_downloads_enabled !== "false");
        setGuestSoftware(sData.settings?.guest_software_catalog_visible !== "false");
      }
    } else if (tab === "tenders") {
      const r = await fetch("/api/tenders", { cache: "no-store" });
      if (r.ok) setTenders(((await r.json()) as { tenders: TenderRow[] }).tenders || []);
    } else if (tab === "activity") {
      const r = await fetch("/api/admin/activity?limit=150", { cache: "no-store" });
      if (r.ok) setLogs(((await r.json()) as { logs: ActivityRow[] }).logs || []);
    }
  }, [role, tab, subFilter]);

  useEffect(() => {
    void loadTab();
  }, [loadTab]);

  // Open specific submission when navigated from a notification (?inspect=<id> or live event)
  useEffect(() => {
    if (role !== "admin" || submissions.length === 0) return;
    const openById = (idStr: string | null) => {
      if (!idStr) return;
      const found = submissions.find((s) => String(s.id) === idStr);
      if (found) {
        if (found.form_type === "travel" || found.form_type === "leave" || found.form_type === "handover") setTab("claims");
        else if (found.form_type === "mom") setTab("moms");
        else setTab("reports");
        setInspectSub(found);
        setNextStatus(found.status);
        setRevNote(found.revision_note || "");
      }
    };

    const inspectParam = new URLSearchParams(window.location.search).get("inspect");
    if (inspectParam) {
      openById(inspectParam);
      window.history.replaceState(null, "", "/admin");
    }

    const onInspect = (e: Event) => {
      openById(String((e as CustomEvent<string>).detail || ""));
    };
    window.addEventListener("sangath:inspect", onInspect);
    return () => window.removeEventListener("sangath:inspect", onInspect);
  }, [role, submissions]);

  useEffect(() => {
    if (role !== "admin" || tab !== "pages") return;
    fetch(`/api/pages/${encodeURIComponent(editSlug)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { page?: { title: string; content: string; version: string; visibility: "guest" | "employee" } } | null) => {
        if (d?.page) {
          setPageTitle(d.page.title);
          setPageContent(d.page.content);
          setPageVer(d.page.version);
          setPageVis(d.page.visibility);
        }
      })
      .catch(() => {});
  }, [role, tab, editSlug]);

  if (role !== "admin") {
    return (
      <div className="container page-section">
        <div className="page-header">
          <h1 className="page-title">Admin Panel</h1>
        </div>
        <div className="access-gate">
          <div className="row" style={{ marginBottom: 10 }}>
            <Lock size={18} strokeWidth={1.65} />
            <h2>Admin Permission Required</h2>
          </div>
          <p className="secondary text-sm" style={{ marginBottom: 16 }}>
            Sign in with an Admin account to manage submissions, notices, files, and users.
          </p>
          <FloodButton size="sm" onClick={openSignIn}>Sign In</FloodButton>
        </div>
      </div>
    );
  }

  const exportCsv = () => {
    const header = ["Ref No", "Type", "Title", "Project", "Author", "Status", "Amount", "Submitted"];
    const rows = submissions.map((s) => [
      s.ref_no,
      s.form_type,
      `"${s.title.replace(/"/g, '""')}"`,
      `"${(s.project_name || "").replace(/"/g, '""')}"`,
      `"${s.author_name}"`,
      s.status,
      String(s.total_amount || 0),
      s.submitted_at,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sangath-submissions-${todayLocalIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const applyDecision = async (status: string) => {
    if (!inspectSub) return;
    if (status === "needs_revision" && !revNote.trim()) {
      toast("Add a note explaining what needs revision");
      return;
    }
    setSavingDecision(true);
    try {
      const res = await fetch(`/api/forms/${inspectSub.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, revision_note: revNote }),
      });
      if (res.ok) {
        toast(`${inspectSub.ref_no} marked ${status.replace("_", " ")}`);
        const updated = { ...inspectSub, status, revision_note: revNote };
        setInspectSub(updated);
        setSubmissions((prev) => prev.map((s) => (s.id === inspectSub.id ? updated : s)));
        window.dispatchEvent(new Event("sangath:refresh-notifs"));
      } else {
        toast("Failed to update submission");
      }
    } finally {
      setSavingDecision(false);
    }
  };

  const toggleSubSort = (col: typeof subSortBy) => {
    if (subSortBy === col) setSubSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSubSortBy(col);
      setSubSortDir("asc");
    }
  };

  const SubSortIcon = ({ col }: { col: typeof subSortBy }) =>
    subSortBy !== col ? (
      <ArrowUpDown size={12} strokeWidth={1.65} className="muted" />
    ) : subSortDir === "asc" ? (
      <ArrowUp size={12} strokeWidth={1.65} />
    ) : (
      <ArrowDown size={12} strokeWidth={1.65} />
    );

  const sortSubs = (list: Submission[]) =>
    [...list].sort((a, b) => {
      const av = String(a[subSortBy] || "");
      const bv = String(b[subSortBy] || "");
      return subSortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    });

  const claimItems = sortSubs(
    submissions.filter(
      (s) => s.form_type === "travel" || s.form_type === "leave" || s.form_type === "handover"
    )
  );
  const reportItems = sortSubs(
    submissions.filter(
      (s) => s.form_type === "snag" || s.form_type === "site_report" || s.form_type === "project_report"
    )
  );
  const momItems = sortSubs(submissions.filter((s) => s.form_type === "mom"));
  const activeList = tab === "claims" ? claimItems : tab === "reports" ? reportItems : momItems;

  const inspectIndex = inspectSub ? activeList.findIndex((s) => s.id === inspectSub.id) : -1;
  const openByIndex = (list: Submission[], idx: number) => {
    const target = list[idx];
    if (!target) return;
    setInspectSub(target);
    setNextStatus(target.status);
    setRevNote(target.revision_note || "");
  };

  const publishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: nTitle, body: nBody, category: nCat, visibility: nVis, pinned: nPinned }),
    });
    if (res.ok) {
      setNTitle("");
      setNBody("");
      setNPinned(false);
      toast("Notice published");
      void loadTab();
    }
  };

  const togglePin = async (n: Announcement) => {
    const res = await fetch(`/api/announcements/${n.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinned: !n.pinned }),
    });
    if (res.ok) {
      toast(n.pinned ? "Unpinned notice" : "Pinned notice");
      void loadTab();
    }
  };

  const deleteNotice = async (n: Announcement) => {
    const res = await fetch(`/api/announcements/${n.id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Notice deleted");
      void loadTab();
    }
  };

  const savePage = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/pages/${encodeURIComponent(editSlug)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: pageTitle, content: pageContent, version: pageVer, visibility: pageVis }),
    });
    if (res.ok) toast(`Saved ${editSlug}`);
  };

  const uploadFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fFile || !fTitle) {
      toast("Provide a title and file");
      return;
    }
    const fd = new FormData();
    fd.append("file", fFile);
    fd.append("title", fTitle);
    fd.append("description", fDesc);
    fd.append("category", fCat);
    fd.append("subcategory", fSub);
    fd.append("version", fVer);
    fd.append("visibility", fVis);
    if (fSupersede) fd.append("supersedes_id", fSupersede);
    const res = await fetch("/api/files", { method: "POST", body: fd });
    if (res.ok) {
      setFFile(null);
      setFTitle("");
      setFDesc("");
      setFSupersede("");
      toast("File published");
      window.dispatchEvent(new Event("sangath:refresh-counts"));
      void loadTab();
    } else {
      toast("Upload failed");
    }
  };

  const addRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: rmName, capacity: rmCap, equipment: rmEquip }),
    });
    if (res.ok) {
      setRmName("");
      setRmEquip("");
      toast("Room added");
      void loadTab();
    } else {
      toast("Could not add room");
    }
  };

  const addUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: uEmail, name: uName, designation: uDesig, role: uRole, password: uPassword || undefined }),
    });
    if (res.ok) {
      setUEmail("");
      setUName("");
      setUDesig("");
      setUPassword("");
      invalidateDirectoryCache();
      toast("User added");
      void loadTab();
    } else {
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      toast(d.error || "Could not add user");
    }
  };

  const toggleRole = async (u: UserRow) => {
    const next = u.role === "admin" ? "employee" : "admin";
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: next }),
    });
    if (res.ok) {
      toast(`${u.email} is now ${next}`);
      void loadTab();
    }
  };

  const toggleUserActive = async (u: UserRow) => {
    const next = u.active !== 1;
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: next }),
    });
    if (res.ok) {
      toast(next ? `Restored access for ${u.name}` : `Revoked access for ${u.name}`);
      void loadTab();
    }
  };

  const updateGuestSetting = async (key: string, val: boolean) => {
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [key]: val ? "true" : "false" }),
    });
    if (res.ok) {
      toast("Access policy updated");
    }
  };

  const createTender = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/tenders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        project_name: tProject,
        title: tTitle,
        due_date: tDue,
        estimated_value: Number(tValue) || 0,
        vendor_name: tVendor,
        status: tStatus,
        notes: tNotes,
      }),
    });
    if (res.ok) {
      setTProject("");
      setTTitle("");
      setTValue("");
      setTVendor("");
      setTNotes("");
      toast("Tender created");
      void loadTab();
    } else {
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      toast(d.error || "Could not create tender");
    }
  };

  const updateTenderStatus = async (t: TenderRow, nextStatus: TenderRow["status"]) => {
    const res = await fetch(`/api/tenders/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      toast(`${t.tender_ref} marked ${nextStatus}`);
      void loadTab();
    }
  };

  const deleteTender = async (t: TenderRow) => {
    const res = await fetch(`/api/tenders/${t.id}`, { method: "DELETE" });
    if (res.ok) {
      toast(`Deleted ${t.tender_ref}`);
      void loadTab();
    }
  };

  return (
    <div className="container page-section">
      <div className="page-header no-print">
        <h1 className="page-title">Admin Panel</h1>
      </div>

      <div className="no-print" style={{ marginBottom: 28 }}>
        <Tabs
          items={[
            {
              id: "claims",
              label: "Claims & Requests",
              count: claimItems.filter((s) => s.status === "submitted").length || undefined,
            },
            {
              id: "reports",
              label: "Reports",
              count: reportItems.filter((s) => s.status === "submitted").length || undefined,
            },
            { id: "moms", label: "MOMs", count: momItems.length || undefined },
            { id: "notices", label: "Notices" },
            { id: "pages", label: "Pages" },
            { id: "files", label: "Files" },
            { id: "rooms", label: "Meetings" },
            { id: "tenders", label: "Tenders" },
            { id: "users", label: "Users" },
            { id: "activity", label: "Activity" },
          ]}
          activeId={tab}
          onChange={setTab}
        />
      </div>

      <div key={tab} className="tab-panel-enter">
      {tab === "claims" && (
        <section>
          <div className="section-head">
            <div className="filter-bar">
              {["", "submitted", "under_review", "approved", "needs_revision", "settled"].map((st) => (
                <button
                  key={st || "all"}
                  type="button"
                  className={`filter-chip ${subFilter === st ? "active" : ""}`}
                  onClick={() => setSubFilter(st)}
                >
                  {st ? st.replace("_", " ") : "All"}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-hairline btn-sm" onClick={exportCsv}>
              <Download size={14} strokeWidth={1.65} /> Export CSV
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th><button type="button" className="sort-th" onClick={() => toggleSubSort("ref_no")}>Ref No. <SubSortIcon col="ref_no" /></button></th>
                  <th>Type</th>
                  <th><button type="button" className="sort-th" onClick={() => toggleSubSort("title")}>Title <SubSortIcon col="title" /></button></th>
                  <th><button type="button" className="sort-th" onClick={() => toggleSubSort("author_name")}>Author <SubSortIcon col="author_name" /></button></th>
                  <th>Status</th>
                  <th className="num" aria-label="Review" />
                </tr>
              </thead>
              <tbody>
                {claimItems.length === 0 && (
                  <tr>
                    <td colSpan={6} className="muted">No claims or requests found.</td>
                  </tr>
                )}
                {claimItems.map((s, idx) => (
                  <tr key={s.id} onClick={() => openByIndex(claimItems, idx)} style={{ cursor: "pointer" }}>
                    <td>{s.ref_no}</td>
                    <td className="cell-sans muted">
                      {s.form_type === "travel"
                        ? s.payload?.reimbursementType === "food"
                          ? "Food Reimbursement"
                          : "Travel Reimbursement"
                        : s.form_type === "leave"
                        ? "Leave"
                        : "Handover"}
                    </td>
                    <td className="cell-sans" style={{ fontWeight: 500 }}>{s.title}</td>
                    <td className="cell-sans">{s.author_name}</td>
                    <td>
                      <span className={statusBadgeClass(s.status)}>
                        {s.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="num">
                      {s.status === "submitted" || s.status === "under_review" ? (
                        <button
                          type="button"
                          className="btn btn-ink btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            openByIndex(claimItems, idx);
                          }}
                        >
                          Review
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            openByIndex(claimItems, idx);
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
        </section>
      )}

      {tab === "reports" && (
        <section>
          <div className="section-head">
            <div className="filter-bar">
              {["", "submitted", "under_review", "approved", "needs_revision"].map((st) => (
                <button
                  key={st || "all"}
                  type="button"
                  className={`filter-chip ${subFilter === st ? "active" : ""}`}
                  onClick={() => setSubFilter(st)}
                >
                  {st ? st.replace("_", " ") : "All"}
                </button>
              ))}
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ref No.</th>
                  <th>Type</th>
                  <th>Title</th>
                  <th>Project</th>
                  <th>Author</th>
                  <th>Status</th>
                  <th className="num" aria-label="Review" />
                </tr>
              </thead>
              <tbody>
                {reportItems.length === 0 && (
                  <tr>
                    <td colSpan={7} className="muted">No snag lists, site reports, or project reports yet.</td>
                  </tr>
                )}
                {reportItems.map((s, idx) => (
                  <tr key={s.id} onClick={() => openByIndex(reportItems, idx)} style={{ cursor: "pointer" }}>
                    <td>{s.ref_no}</td>
                    <td className="cell-sans muted">{s.form_type.replace("_", " ")}</td>
                    <td className="cell-sans" style={{ fontWeight: 500 }}>{s.title}</td>
                    <td className="cell-sans">{s.project_name || "—"}</td>
                    <td className="cell-sans">{s.author_name}</td>
                    <td>
                      <span className={statusBadgeClass(s.status)}>
                        {s.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="num">
                      {s.status === "submitted" || s.status === "under_review" ? (
                        <button
                          type="button"
                          className="btn btn-ink btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            openByIndex(reportItems, idx);
                          }}
                        >
                          Review
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            openByIndex(reportItems, idx);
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
        </section>
      )}

      {tab === "moms" && (
        <section>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ref No.</th>
                  <th>Meeting Title</th>
                  <th>Project</th>
                  <th>Recorded By</th>
                  <th>Meeting Date</th>
                  <th className="num" aria-label="Read" />
                </tr>
              </thead>
              <tbody>
                {momItems.length === 0 && (
                  <tr>
                    <td colSpan={6} className="muted">No Minutes of Meeting saved yet.</td>
                  </tr>
                )}
                {momItems.map((m, idx) => (
                  <tr key={m.id} onClick={() => openByIndex(momItems, idx)} style={{ cursor: "pointer" }}>
                    <td>{m.ref_no}</td>
                    <td className="cell-sans" style={{ fontWeight: 500 }}>{m.title}</td>
                    <td className="cell-sans">{m.project_name || "—"}</td>
                    <td className="cell-sans">{m.author_name}</td>
                    <td className="muted">
                      {formatDate(String(m.payload?.meetingDate || m.submitted_at))}
                    </td>
                    <td className="num">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          openByIndex(momItems, idx);
                        }}
                      >
                        Read
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "notices" && (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <form onSubmit={(e) => void publishNotice(e)} className="card stack-md">
            <div className="section-label">Publish Notice</div>
            <label className="field">
              <span className="field-label">Title</span>
              <input required className="input-box" value={nTitle} onChange={(e) => setNTitle(e.target.value)} />
            </label>
            <AutoGrowTextarea label="Message" required rows={4} value={nBody} onChange={setNBody} />
            <div className="grid-2">
              <Select
                label="Category"
                value={nCat}
                onChange={setNCat}
                options={["Studio Notice", "Holiday", "Software Update", "Project Milestone"].map((v) => ({ value: v, label: v }))}
              />
              <Select
                label="Audience"
                value={nVis}
                onChange={(v) => setNVis(v as "public" | "employee")}
                options={[
                  { value: "public", label: "Public" },
                  { value: "employee", label: "Staff Only" },
                ]}
              />
            </div>
            <div className="row-between" style={{ paddingTop: 4 }}>
              <button
                type="button"
                aria-pressed={nPinned}
                onClick={() => setNPinned((v) => !v)}
                className="btn btn-hairline btn-sm"
                style={
                  nPinned
                    ? { borderColor: "var(--accent)", color: "var(--accent)", background: "var(--surface)" }
                    : undefined
                }
              >
                <Pin size={14} strokeWidth={1.65} fill={nPinned ? "currentColor" : "none"} />
                <span>{nPinned ? "Pinned" : "Pin"}</span>
              </button>
              <FloodButton type="submit" size="sm">Publish</FloodButton>
            </div>
          </form>

          <div className="card">
            <div className="section-label" style={{ marginBottom: 10 }}>Published Notices</div>
            {notices.length === 0 && <p className="muted text-sm">No notices published yet.</p>}
            {notices.map((n) => (
              <div key={n.id} className="row-between" style={{ padding: "12px 0", borderBottom: "1px solid var(--hairline)" }}>
                <div style={{ minWidth: 0 }}>
                  <div className="text-sm" style={{ fontWeight: 500 }}>{n.title}</div>
                  <div className="tabular muted text-xs">
                    {n.category} · {n.visibility}{n.pinned ? " · Pinned" : ""}
                  </div>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => void togglePin(n)}
                    data-tip={n.pinned ? "Unpin" : "Pin"}
                    aria-label={n.pinned ? "Unpin notice" : "Pin notice"}
                    style={n.pinned ? { color: "var(--accent)" } : undefined}
                  >
                    <Pin size={14} strokeWidth={1.65} fill={n.pinned ? "currentColor" : "none"} />
                  </button>
                  <HoldToConfirmButton
                    label="Delete"
                    confirmLabel="Hold..."
                    durationMs={900}
                    onConfirm={() => void deleteNotice(n)}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "pages" && (
        <form onSubmit={(e) => void savePage(e)} className="card stack-md" style={{ maxWidth: 820 }}>
          <div className="section-label">Document Editor</div>
          <div className="grid-2">
            <Select label="Document" value={editSlug} onChange={setEditSlug} options={PAGE_SLUGS} />
            <Select
              label="Audience"
              value={pageVis}
              onChange={(v) => setPageVis(v as "guest" | "employee")}
              options={[
                { value: "guest", label: "Public" },
                { value: "employee", label: "Staff Only" },
              ]}
            />
          </div>
          <div className="grid-2">
            <label className="field">
              <span className="field-label">Title</span>
              <input required className="input-box" value={pageTitle} onChange={(e) => setPageTitle(e.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">Revision</span>
              <input required className="input-box tabular" value={pageVer} onChange={(e) => setPageVer(e.target.value)} />
            </label>
          </div>
          <AutoGrowTextarea
            label="Content (Markdown)"
            required
            rows={14}
            className="tabular"
            value={pageContent}
            onChange={setPageContent}
          />
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <FloodButton type="submit" size="sm">Save Document</FloodButton>
          </div>
        </form>
      )}

      {tab === "files" && (
        <div className="stack-lg">
          <form onSubmit={(e) => void uploadFile(e)} className="card stack-md">
            <div className="section-label">Upload File</div>
            <div className="grid-3">
              <label className="field">
                <span className="field-label">Title</span>
                <input required className="input-box" value={fTitle} onChange={(e) => setFTitle(e.target.value)} />
              </label>
              <Select
                label="Category"
                value={fCat}
                onChange={setFCat}
                options={[
                  { value: "standard", label: "Archicad Standard" },
                  { value: "reference", label: "Reference File" },
                  { value: "lineweight", label: "Lineweight Drawing" },
                  { value: "software", label: "Software" },
                  { value: "graphics_outreach", label: "Outreach (Graphics & Comm.)" },
                  { value: "graphics_standards", label: "Graphics Standards (Graphics & Comm.)" },
                  { value: "graphics_social", label: "Social Media (Graphics & Comm.)" },
                  { value: "graphics_models", label: "Models & Photographs (Graphics & Comm.)" },
                  { value: "graphics_publications", label: "Publications (Graphics & Comm.)" },
                  { value: "ai_resource", label: "AI Resources (Software & AI)" },
                  { value: "quantity", label: "Quantity (Engineering)" },
                  { value: "compliance", label: "Compliance (Engineering)" },
                  { value: "graphic", label: "Graphic Standards (Engineering)" },
                  { value: "tender", label: "Tender Documents" },
                  { value: "misc", label: "Misc" },
                  { value: "template", label: "Blank Format (Formats)" },
                  { value: "form_template", label: "Blank Form (Forms)" },
                ]}
              />
              <label className="field">
                <span className="field-label">Version</span>
                <input required className="input-box tabular" value={fVer} onChange={(e) => setFVer(e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">Subcategory</span>
                <input className="input-box" value={fSub} onChange={(e) => setFSub(e.target.value)} />
              </label>
              <Select
                label="Audience"
                value={fVis}
                onChange={(v) => setFVis(v as "guest" | "employee")}
                options={[
                  { value: "employee", label: "Staff Only" },
                  { value: "guest", label: "Public" },
                ]}
              />
              <Select
                label="Replaces (optional)"
                value={fSupersede}
                onChange={setFSupersede}
                options={[
                  { value: "", label: "None" },
                  ...files.filter((f) => f.is_current === 1).map((f) => ({
                    value: String(f.id),
                    label: `${f.title} (v${f.version})`,
                  })),
                ]}
              />
            </div>
            <label className="field">
              <span className="field-label">Description</span>
              <input className="input-box" value={fDesc} onChange={(e) => setFDesc(e.target.value)} />
            </label>
            <Dropzone
              label={fFile ? `Selected: ${fFile.name}` : "Drop file or click to browse"}
              onFiles={(list) => setFFile(list[0] || null)}
            />
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <FloodButton type="submit" size="sm">Publish File</FloodButton>
            </div>
          </form>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Version</th>
                  <th>Audience</th>
                  <th>State</th>
                  <th className="num">Size</th>
                  <th className="num" aria-label="Download" />
                </tr>
              </thead>
              <tbody>
                {files.map((f) => (
                  <tr key={f.id}>
                    <td className="cell-sans" style={{ fontWeight: 500 }}>{f.title}</td>
                    <td className="cell-sans muted">{FILE_CATEGORY_LABELS[f.category] || f.category}</td>
                    <td className="muted">v{f.version}</td>
                    <td className="muted">{f.visibility}</td>
                    <td className="muted">{f.is_current ? "Current" : "Archived"}</td>
                    <td className="num muted">{formatBytes(f.size_bytes)}</td>
                    <td className="num">
                      <div className="row" style={{ justifyContent: "flex-end", gap: 4 }}>
                        {/\.(pdf|docx|pptx|xlsx|xls|csv|tsv|zip|ifc|png|jpe?g|webp|gif|svg|txt|md|json)$/i.test(f.original_name || f.title) && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() =>
                              setDocViewerTarget({
                                title: f.title,
                                filename: f.original_name || f.title,
                                previewUrl: `/api/files/${f.id}/preview`,
                                downloadUrl: `/api/files/${f.id}/download`,
                                inlineUrl: `/api/files/${f.id}/download?inline=1`,
                                sizeBytes: f.size_bytes,
                              })
                            }
                          >
                            Preview
                          </button>
                        )}
                        <a href={`/api/files/${f.id}/download`} className="btn btn-ghost btn-sm">Download</a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "rooms" && (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <form onSubmit={(e) => void addRoom(e)} className="card stack-md">
            <div className="section-label">Add Room</div>
            <label className="field">
              <span className="field-label">Room Name</span>
              <input required className="input-box" value={rmName} onChange={(e) => setRmName(e.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">Capacity</span>
              <input type="number" min={1} className="input-box tabular" value={rmCap} onChange={(e) => setRmCap(Number(e.target.value))} />
            </label>
            <label className="field">
              <span className="field-label">Equipment</span>
              <input className="input-box" value={rmEquip} onChange={(e) => setRmEquip(e.target.value)} />
            </label>
            <FloodButton type="submit" size="sm"><Plus size={14} strokeWidth={1.65} /> Add Room</FloodButton>
          </form>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Room</th>
                  <th className="num">Seats</th>
                  <th>Equipment</th>
                </tr>
              </thead>
              <tbody>
                {rooms.map((r) => (
                  <tr key={r.id}>
                    <td className="cell-sans" style={{ fontWeight: 500 }}>{r.name}</td>
                    <td className="num">{r.capacity}</td>
                    <td className="cell-sans muted">{r.equipment}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "tenders" && (
        <div className="stack-lg">
          <form onSubmit={(e) => void createTender(e)} className="card stack-md">
            <div className="section-label">Add Tender Package</div>
            <div className="grid-3">
              <label className="field">
                <span className="field-label">Project</span>
                <input required className="input-box" value={tProject} onChange={(e) => setTProject(e.target.value)} placeholder="Ahmedabad Civic Pavilion" />
              </label>
              <label className="field">
                <span className="field-label">Package Title</span>
                <input required className="input-box" value={tTitle} onChange={(e) => setTTitle(e.target.value)} placeholder="Civil & Structural Works" />
              </label>
              <DatePicker label="Bid Due Date" value={tDue} onChange={setTDue} />
            </div>
            <div className="grid-3">
              <label className="field">
                <span className="field-label">Estimated Value (₹)</span>
                <input type="number" min={0} className="input-box tabular" value={tValue} onChange={(e) => setTValue(e.target.value)} placeholder="0" />
              </label>
              <label className="field">
                <span className="field-label">Shortlisted / Awarded Vendor</span>
                <input className="input-box" value={tVendor} onChange={(e) => setTVendor(e.target.value)} placeholder="Optional" />
              </label>
              <Select
                label="Status"
                value={tStatus}
                onChange={(v) => setTStatus(v as TenderRow["status"])}
                options={["Draft", "Floating", "Evaluation", "Awarded", "Closed"].map((v) => ({ value: v, label: v }))}
              />
            </div>
            <AutoGrowTextarea label="Scope & Notes" rows={2} value={tNotes} onChange={setTNotes} />
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <FloodButton type="submit" size="sm"><Plus size={14} strokeWidth={1.65} /> Add Tender</FloodButton>
            </div>
          </form>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ref</th>
                  <th>Project</th>
                  <th>Package</th>
                  <th>Due Date</th>
                  <th className="num">Est. Value</th>
                  <th>Vendor</th>
                  <th>Status</th>
                  <th className="num" aria-label="Manage" />
                </tr>
              </thead>
              <tbody>
                {tenders.length === 0 && (
                  <tr>
                    <td colSpan={8} className="muted">No tenders logged yet.</td>
                  </tr>
                )}
                {tenders.map((t) => (
                  <tr key={t.id}>
                    <td>{t.tender_ref}</td>
                    <td className="cell-sans">{t.project_name}</td>
                    <td className="cell-sans">
                      <div style={{ fontWeight: 500 }}>{t.title}</div>
                      {t.notes && <div className="muted text-xs ellipsis" data-tip={t.notes}>{t.notes}</div>}
                    </td>
                    <td className="muted">{formatDate(t.due_date)}</td>
                    <td className="num">{t.estimated_value > 0 ? formatCurrency(t.estimated_value) : "—"}</td>
                    <td className="cell-sans muted">{t.vendor_name || "—"}</td>
                    <td style={{ minWidth: 136 }}>
                      <Select
                        value={t.status}
                        onChange={(v) => void updateTenderStatus(t, v as TenderRow["status"])}
                        options={["Draft", "Floating", "Evaluation", "Awarded", "Closed"].map((v) => ({ value: v, label: v }))}
                      />
                    </td>
                    <td className="num">
                      <HoldToConfirmButton
                        label="Delete"
                        confirmLabel="Hold..."
                        durationMs={900}
                        onConfirm={() => void deleteTender(t)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "users" && (
        <div className="stack-lg">
          <div className="card stack-md">
            <div className="section-label">Guest &amp; Portal Access Controls</div>
            <div className="grid-2">
              <Switch
                checked={guestDownloads}
                onChange={(v) => {
                  setGuestDownloads(v);
                  void updateGuestSetting("guest_downloads_enabled", v);
                }}
                label="Allow Guests (interns/visitors) to download public standards & templates"
              />
              <Switch
                checked={guestSoftware}
                onChange={(v) => {
                  setGuestSoftware(v);
                  void updateGuestSetting("guest_software_catalog_visible", v);
                }}
                label="Show Software catalog visibility to Guests"
              />
            </div>
          </div>

          <form onSubmit={(e) => void addUser(e)} className="card stack-md">
            <div className="section-label">Add Studio Account</div>
            <div className="grid-4" style={{ alignItems: "end" }}>
              <label className="field">
                <span className="field-label">Email</span>
                <input required type="email" className="input-box" value={uEmail} onChange={(e) => setUEmail(e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">Full Name</span>
                <input required className="input-box" value={uName} onChange={(e) => setUName(e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">Designation</span>
                <input className="input-box" value={uDesig} onChange={(e) => setUDesig(e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">Password (optional)</span>
                <input type="password" className="input-box" value={uPassword} onChange={(e) => setUPassword(e.target.value)} />
              </label>
            </div>
            <div className="row-between">
              <div style={{ width: 180 }}>
                <Select
                  label="Role"
                  value={uRole}
                  onChange={(v) => setURole(v as "employee" | "admin")}
                  options={[
                    { value: "employee", label: "Employee" },
                    { value: "admin", label: "Admin" },
                  ]}
                />
              </div>
              <FloodButton type="submit" size="sm">Add User</FloodButton>
            </div>
          </form>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Access</th>
                  <th>Last Seen</th>
                  <th className="num" aria-label="Manage" />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} style={{ opacity: u.active === 1 ? 1 : 0.52 }}>
                    <td className="cell-sans" style={{ fontWeight: 500 }}>{u.name}</td>
                    <td>{u.email}</td>
                    <td className="muted">{u.role}</td>
                    <td>
                      <span className={`badge ${u.active === 1 ? "badge-ok" : "badge-danger"}`}>
                        {u.active === 1 ? "Active" : "Revoked"}
                      </span>
                    </td>
                    <td className="muted">{formatDate(u.last_seen_at)}</td>
                    <td className="num">
                      <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void toggleRole(u)}>
                          Make {u.role === "admin" ? "Employee" : "Admin"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-hairline btn-sm"
                          style={u.active === 1 ? { borderColor: "var(--danger)", color: "var(--danger)" } : undefined}
                          onClick={() => void toggleUserActive(u)}
                        >
                          {u.active === 1 ? "Revoke" : "Restore"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "activity" && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Summary</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="muted">{formatDateTime(l.created_at)}</td>
                  <td>{l.actor_email}</td>
                  <td>{l.action}</td>
                  <td className="cell-sans">{l.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>

      <Modal
        open={Boolean(inspectSub)}
        onClose={() => setInspectSub(null)}
        title={inspectSub?.title || "Submission"}
        subtitle={inspectSub ? `${inspectSub.ref_no} · ${inspectSub.author_name}` : undefined}
        size="lg"
        footer={
          inspectSub && (
            <div className="row-between" style={{ width: "100%" }}>
              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-hairline btn-sm"
                  disabled={inspectIndex <= 0}
                  onClick={() => openByIndex(activeList, inspectIndex - 1)}
                  aria-label="Previous submission"
                >
                  <ChevronLeft size={14} strokeWidth={1.65} />
                </button>
                <button
                  type="button"
                  className="btn btn-hairline btn-sm"
                  disabled={inspectIndex < 0 || inspectIndex >= activeList.length - 1}
                  onClick={() => openByIndex(activeList, inspectIndex + 1)}
                  aria-label="Next submission"
                >
                  <ChevronRight size={14} strokeWidth={1.65} />
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}>
                  <Printer size={14} strokeWidth={1.65} /> Print
                </button>
              </div>

              {inspectSub.form_type !== "mom" && (
                <div className="row" style={{ gap: 8 }}>
                  {inspectSub.status === "needs_revision" ? (
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled
                      style={{
                        background: "var(--surface)",
                        border: "1px solid var(--hairline)",
                        color: "var(--ink-secondary)",
                        opacity: 1,
                        cursor: "default",
                      }}
                    >
                      Sent for Revision
                    </button>
                  ) : inspectSub.status === "settled" ? (
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled
                      style={{
                        background: "var(--surface)",
                        border: "1px solid var(--success)",
                        color: "var(--success)",
                        opacity: 1,
                        cursor: "default",
                      }}
                    >
                      Settled
                    </button>
                  ) : inspectSub.status === "approved" ? (
                    inspectSub.form_type === "travel" ? (
                      <AccentButton
                        size="sm"
                        loading={savingDecision}
                        onClick={() => void applyDecision("settled")}
                      >
                        Mark Settled
                      </AccentButton>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled
                        style={{
                          background: "var(--surface)",
                          border: "1px solid var(--success)",
                          color: "var(--success)",
                          opacity: 1,
                          cursor: "default",
                        }}
                      >
                        Approved
                      </button>
                    )
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn btn-hairline btn-sm"
                        disabled={savingDecision}
                        onClick={() => void applyDecision("needs_revision")}
                        style={{ borderColor: "var(--danger)", color: "var(--danger)" }}
                      >
                        Request Revision
                      </button>
                      <AccentButton
                        size="sm"
                        loading={savingDecision}
                        onClick={() => void applyDecision("approved")}
                      >
                        Approve
                      </AccentButton>
                    </>
                  )}
                </div>
              )}
            </div>
          )
        }
      >
        {inspectSub && (
          <div className="stack-md">
            <div className="row-between">
              <div className="tabular muted text-xs">
                {inspectSub.project_name || "No project"} · {formatDateTime(inspectSub.submitted_at)}
              </div>
              <span className={statusBadgeClass(inspectSub.status)}>
                {inspectSub.status.replace("_", " ")}
              </span>
            </div>

            {inspectSub.total_amount > 0 && (
              <div style={{ padding: "12px 16px", background: "var(--surface)", border: "1px solid var(--hairline)" }} className="row-between">
                <span className="tabular muted text-xs">Total Claim</span>
                <span className="tabular" style={{ fontSize: "1.35rem", fontWeight: 500 }}>
                  {formatCurrency(inspectSub.total_amount)}
                </span>
              </div>
            )}

            <SubmissionDetailView formType={inspectSub.form_type} payload={inspectSub.payload} />

            {inspectSub.attachments?.length > 0 && (() => {
              const isImageAtt = (att: Submission["attachments"][number]) =>
                Boolean(att.mime_type?.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(att.filename));
              const imageAtts: ViewerImage[] = inspectSub.attachments
                .filter(isImageAtt)
                .map((att) => ({
                  id: att.id,
                  src: `/api/attachments/${att.id}`,
                  filename: att.filename,
                  sizeBytes: att.size_bytes,
                }));

              return (
                <div className="stack-sm">
                  <div className="section-label">Receipts &amp; Photos</div>
                  <div className="stack-sm">
                    {inspectSub.attachments.map((att) => {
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
              );
            })()}

            {inspectSub.form_type !== "mom" && (
              <AutoGrowTextarea
                label="Note to Submitter"
                rows={2}
                placeholder="Required if requesting revision..."
                value={revNote}
                onChange={setRevNote}
              />
            )}
          </div>
        )}
      </Modal>

      <ImageViewer
        images={
          inspectSub
            ? inspectSub.attachments
                .filter((att) => att.mime_type?.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(att.filename))
                .map((att) => ({
                  id: att.id,
                  src: `/api/attachments/${att.id}`,
                  filename: att.filename,
                  sizeBytes: att.size_bytes,
                }))
            : []
        }
        index={viewerIndex}
        onClose={() => setViewerIndex(-1)}
        onChangeIndex={setViewerIndex}
      />
      <DocumentViewer target={docViewerTarget} onClose={() => setDocViewerTarget(null)} />
    </div>
  );
}
