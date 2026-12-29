"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Download, Eye, EyeOff, Lock, Pin, Plus, Printer, Trash2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { hasConsoleAccess, ROLE_LABELS, STAFF_ROLES, type StaffRole } from "@/lib/roles";
import { useToast } from "@/components/providers/ToastProvider";
import { Modal } from "@/components/ui/Modal";
import { Drawer } from "@/components/ui/Drawer";
import { DocumentViewer, type DocumentViewerTarget } from "@/components/ui/DocumentViewer";
import { ImageViewer, ViewerImage } from "@/components/ui/ImageViewer";
import { AccentButton, FloodButton, HoldToConfirmButton } from "@/components/ui/Button";
import { AutoGrowTextarea, Dropzone, Select, Switch } from "@/components/ui/Inputs";
import { DatePicker } from "@/components/ui/DatePicker";
import { SubmissionDetailView } from "@/components/features/SubmissionDetailView";
import { invalidateDirectoryCache } from "@/components/ui/EmployeePicker";
import {
  copyTextToClipboard,
  csvCell,
  FILE_CATEGORY_LABELS,
  formatBytes,
  formatCurrency,
  formatDate,
  formatDateTime,
  statusBadgeClass,
  todayLocalIso,
} from "@/lib/format";

interface DevNoteRow {
  id: number;
  author_name: string;
  author_email: string;
  route: string;
  selector: string;
  text: string;
  note: string;
  created_at: string;
}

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
  role: StaffRole;
  password_plain?: string;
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

const CORE_PAGE_ROUTES: Record<string, string> = {
  readme: "/readme",
  "onboarding-intern": "/onboarding",
  "onboarding-staff": "/onboarding",
  handbook: "/handbook",
  "internship-format": "/internship",
};

const DEFAULT_PAGE_SLUGS = [
  { value: "readme", label: "Portal Readme" },
  { value: "onboarding-intern", label: "Onboarding — Intern" },
  { value: "onboarding-staff", label: "Onboarding — Employee" },
  { value: "handbook", label: "Employee Handbook" },
  { value: "internship-format", label: "Internship Format" },
];

function slugifyDocTitle(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
}

export default function AdminPage() {
  const { role, openSignIn } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState(() => (role === "dev" ? "notes" : "claims"));
  const activeFetchRef = useRef<AbortController | null>(null);

  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [inspectSub, setInspectSub] = useState<Submission | null>(null);
  const [nextStatus, setNextStatus] = useState("under_review");
  const [revNote, setRevNote] = useState("");
  const [subFilter, setSubFilter] = useState("");
  const [claimTypeFilter, setClaimTypeFilter] = useState("");
  const [savingDecision, setSavingDecision] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(-1);
  const [docViewerTarget, setDocViewerTarget] = useState<DocumentViewerTarget | null>(null);
  const [subSortBy, setSubSortBy] = useState<"ref_no" | "title" | "author_name">("ref_no");
  const [subSortDir, setSubSortDir] = useState<"asc" | "desc">("desc");

  const [noticeDrawerOpen, setNoticeDrawerOpen] = useState(false);
  const [notices, setNotices] = useState<Announcement[]>([]);
  const [nTitle, setNTitle] = useState("");
  const [nBody, setNBody] = useState("");
  const [nCat, setNCat] = useState("Studio Notice");
  const [nVis, setNVis] = useState<"public" | "employee">("public");
  const [nPinned, setNPinned] = useState(false);

  const [editSlug, setEditSlug] = useState("readme");
  const [pageOptions, setPageOptions] = useState<Array<{ value: string; label: string }>>(DEFAULT_PAGE_SLUGS);
  const [pageTitle, setPageTitle] = useState("");
  const [pageContent, setPageContent] = useState("");
  const [pageVer, setPageVer] = useState("1.0");
  const [pageVis, setPageVis] = useState<"guest" | "employee">("guest");
  const [newDocOpen, setNewDocOpen] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState("");
  const [newDocSlug, setNewDocSlug] = useState("");
  const [newDocVis, setNewDocVis] = useState<"guest" | "employee">("employee");
  const [newDocVer, setNewDocVer] = useState("1.0");
  const [creatingDoc, setCreatingDoc] = useState(false);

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

  const [userDrawerOpen, setUserDrawerOpen] = useState(false);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [uName, setUName] = useState("");
  const [uDesig, setUDesig] = useState("");
  const [uRole, setURole] = useState<StaffRole>("employee");
  const [uPassword, setUPassword] = useState("");
  const [revealedPw, setRevealedPw] = useState<Record<number, boolean>>({});
  const [pwModalUser, setPwModalUser] = useState<UserRow | null>(null);
  const [pwModalValue, setPwModalValue] = useState("");
  const [pwModalSaving, setPwModalSaving] = useState(false);

  const [logs, setLogs] = useState<ActivityRow[]>([]);
  const [approvalLogs, setApprovalLogs] = useState<ActivityRow[]>([]);
  const [problems, setProblems] = useState<
    Array<{
      id: number;
      author_name: string;
      route: string;
      description: string;
      has_screenshot: boolean;
      screenshot_name: string;
      status: "open" | "resolved";
      created_at: string;
    }>
  >([]);
  const [previewProblem, setPreviewProblem] = useState<{
    id: number;
    author_name: string;
    route: string;
    description: string;
  } | null>(null);
  const [cvs, setCvs] = useState<
    Array<{
      user_id: number;
      name: string;
      designation: string;
      updated_at: string;
      has_docx: boolean;
      docx_filename: string;
      docx_size_bytes: number;
    }>
  >([]);
  const [devNotes, setDevNotes] = useState<DevNoteRow[]>([]);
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
    if (!hasConsoleAccess(role)) return;
    if (role === "dev" && (tab === "claims" || tab === "reports" || tab === "moms")) return;
    activeFetchRef.current?.abort();
    const controller = new AbortController();
    activeFetchRef.current = controller;
    const opts = { cache: "no-store" as const, signal: controller.signal };
    try {
      if (tab === "claims" || tab === "reports" || tab === "moms") {
        const qs = new URLSearchParams({ all: "1" });
        if (subFilter && tab !== "moms") qs.set("status", subFilter);
        const r = await fetch(`/api/forms?${qs.toString()}`, opts);
        if (r.ok) setSubmissions(((await r.json()) as { submissions: Submission[] }).submissions || []);
      } else if (tab === "notices") {
        const r = await fetch("/api/announcements?archived=1", opts);
        if (r.ok) setNotices(((await r.json()) as { announcements: Announcement[] }).announcements || []);
      } else if (tab === "files") {
        const r = await fetch("/api/files?history=1", opts);
        if (r.ok) setFiles(((await r.json()) as { files: FileRow[] }).files || []);
      } else if (tab === "rooms" && role === "admin") {
        const r = await fetch("/api/rooms", opts);
        if (r.ok) setRooms(((await r.json()) as { rooms: RoomRow[] }).rooms || []);
      } else if (tab === "users" && role === "admin") {
        const [uRes, sRes] = await Promise.all([
          fetch("/api/admin/users", opts),
          fetch("/api/admin/settings", opts),
        ]);
        if (uRes.ok) setUsers(((await uRes.json()) as { users: UserRow[] }).users || []);
        if (sRes.ok) {
          const sData = (await sRes.json()) as { settings?: Record<string, string> };
          setGuestDownloads(sData.settings?.guest_downloads_enabled !== "false");
          setGuestSoftware(sData.settings?.guest_software_catalog_visible !== "false");
        }
      } else if (tab === "tenders") {
        const r = await fetch("/api/tenders", opts);
        if (r.ok) setTenders(((await r.json()) as { tenders: TenderRow[] }).tenders || []);
      } else if (tab === "activity" && role === "admin") {
        const r = await fetch("/api/admin/activity?limit=150", opts);
        if (r.ok) setLogs(((await r.json()) as { logs: ActivityRow[] }).logs || []);
      } else if (tab === "approvals" && (role === "admin" || role === "studio_lead" || role === "accounts")) {
        const r = await fetch("/api/admin/activity?scope=approvals&limit=150", opts);
        if (r.ok) setApprovalLogs(((await r.json()) as { logs: ActivityRow[] }).logs || []);
      } else if (tab === "cvs" && role === "admin") {
        const r = await fetch("/api/cv?all=1", opts);
        if (r.ok) {
          const d = (await r.json()) as {
            cvs?: Array<{
              user_id: number;
              name: string;
              designation: string;
              updated_at: string;
              has_docx: boolean;
              docx_filename: string;
              docx_size_bytes: number;
            }>;
          };
          setCvs(d.cvs || []);
        }
      } else if (tab === "problems" && (role === "admin" || role === "dev")) {
        const r = await fetch("/api/problems", opts);
        if (r.ok) {
          const d = (await r.json()) as {
            problems?: Array<{
              id: number;
              author_name: string;
              route: string;
              description: string;
              has_screenshot: boolean;
              screenshot_name: string;
              status: "open" | "resolved";
              created_at: string;
            }>;
          };
          setProblems(d.problems || []);
        }
      } else if (tab === "notes" && (role === "admin" || role === "dev")) {
        const r = await fetch("/api/dev-notes", opts);
        if (r.ok) setDevNotes(((await r.json()) as { notes: DevNoteRow[] }).notes || []);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      toast("Network error while loading data");
    }
  }, [role, tab, subFilter, toast]);

  useEffect(() => {
    void loadTab();
    return () => {
      activeFetchRef.current?.abort();
    };
  }, [loadTab]);

  // Open specific submission when navigated from a notification (?inspect=<id> or live event)
  useEffect(() => {
    if (!hasConsoleAccess(role) || submissions.length === 0) return;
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

  const loadPagesList = useCallback(async () => {
    try {
      const r = await fetch("/api/pages", { cache: "no-store" });
      if (!r.ok) return;
      const d = (await r.json()) as { pages?: Array<{ slug: string; title: string }> };
      const rows = d.pages || [];
      const map = new Map<string, string>();
      for (const def of DEFAULT_PAGE_SLUGS) map.set(def.value, def.label);
      for (const row of rows) map.set(row.slug, row.title || row.slug);
      setPageOptions(Array.from(map.entries()).map(([value, label]) => ({ value, label })));
    } catch {
      toast("Could not refresh document list");
    }
  }, [toast]);

  useEffect(() => {
    if ((role !== "admin" && role !== "dev") || tab !== "pages") return;
    let active = true;
    void loadPagesList();
    setPageTitle("");
    setPageContent("");
    setPageVer("1.0");
    fetch(`/api/pages/${encodeURIComponent(editSlug)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { page?: { title: string; content: string; version: string; visibility: "guest" | "employee" } } | null) => {
        if (!active) return;
        if (d?.page) {
          setPageTitle(d.page.title);
          setPageContent(d.page.content);
          setPageVer(d.page.version);
          setPageVis(d.page.visibility);
        } else {
          toast("Could not load document");
        }
      })
      .catch(() => {
        if (active) toast("Could not load document");
      });
    return () => {
      active = false;
    };
  }, [role, tab, editSlug, loadPagesList, toast]);

  if (!hasConsoleAccess(role)) {
    return (
      <div className="container page-section">
        <div className="page-header">
          <h1 className="page-title">Console</h1>
        </div>
        <div className="access-gate">
          <div className="row" style={{ marginBottom: 10 }}>
            <Lock size={18} strokeWidth={1.65} />
            <h2>Console Permission Required</h2>
          </div>
          <p className="secondary text-sm" style={{ marginBottom: 16 }}>
            Sign in with an Admin, Studio Lead, Accounts, or Dev account to open the studio console.
          </p>
          <FloodButton size="sm" onClick={openSignIn}>Sign In</FloodButton>
        </div>
      </div>
    );
  }

  const exportCsv = () => {
    const header = ["Ref No", "Type", "Title", "Project", "Author", "Status", "Amount", "Submitted"];
    const rows = activeList.map((s) => [
      csvCell(s.ref_no),
      csvCell(s.form_type),
      csvCell(s.title),
      csvCell(s.project_name || ""),
      csvCell(s.author_name),
      csvCell(s.status),
      csvCell(s.total_amount || 0),
      csvCell(s.submitted_at),
    ]);
    const csv = [header.map(csvCell).join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const suffix = subFilter ? `-${subFilter}` : "";
    a.download = `sangath-${tab}${suffix}-${todayLocalIso()}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const quickUpdateStatus = async (sub: Submission, status: string, note = "") => {
    if (status === "needs_revision" && !note.trim()) {
      toast("Add a note explaining what needs revision");
      return false;
    }
    setSavingDecision(true);
    try {
      const res = await fetch(`/api/forms/${sub.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, revision_note: note }),
      });
      if (res.ok) {
        toast(`${sub.ref_no} marked ${status.replace("_", " ")}`);
        const updated = { ...sub, status, revision_note: note };
        setSubmissions((prev) => prev.map((s) => (s.id === sub.id ? updated : s)));
        if (inspectSub?.id === sub.id) setInspectSub(updated);
        window.dispatchEvent(new Event("sangath:refresh-notifs"));
        return true;
      }
      toast("Failed to update submission");
      return false;
    } finally {
      setSavingDecision(false);
    }
  };

  const applyDecision = async (status: string) => {
    if (!inspectSub) return;
    await quickUpdateStatus(inspectSub, status, revNote);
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

  const statusRank = (status: string) =>
    status === "approved" ? 1 : status === "settled" ? 2 : 0;

  const sortSubs = (list: Submission[]) =>
    [...list].sort((a, b) => {
      const ra = statusRank(a.status);
      const rb = statusRank(b.status);
      if (ra !== rb) return ra - rb;
      const av = String(a[subSortBy] || "");
      const bv = String(b[subSortBy] || "");
      return subSortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    });

  const claimItems = sortSubs(
    submissions.filter((s) => {
      if (s.form_type !== "travel" && s.form_type !== "leave" && s.form_type !== "handover") return false;
      if (claimTypeFilter && s.form_type !== claimTypeFilter) return false;
      return true;
    })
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
    setViewerIndex(-1);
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
      setNoticeDrawerOpen(false);
      toast("Notice published");
      void loadTab();
    } else {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      toast(data.error || "Could not publish notice");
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
    } else {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      toast(data.error || "Could not update pin");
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
    if (res.ok) {
      toast(`Saved ${pageTitle || editSlug}`);
      void loadPagesList();
    } else {
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      toast(d.error || "Could not save document");
    }
  };

  const createDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = slugifyDocTitle(newDocSlug || newDocTitle);
    if (!newDocTitle.trim() || !cleanSlug) {
      toast("Enter a valid document title");
      return;
    }
    setCreatingDoc(true);
    try {
      const initialContent = `## ${newDocTitle.trim()}\n\nAdd content here...`;
      const res = await fetch(`/api/pages/${encodeURIComponent(cleanSlug)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newDocTitle.trim(),
          content: initialContent,
          version: newDocVer.trim() || "1.0",
          visibility: newDocVis,
        }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast(d.error || "Could not create document");
        return;
      }
      setNewDocOpen(false);
      setNewDocTitle("");
      setNewDocSlug("");
      setNewDocVer("1.0");
      setNewDocVis("employee");
      await loadPagesList();
      setEditSlug(cleanSlug);
      setPageTitle(newDocTitle.trim());
      setPageContent(initialContent);
      setPageVer(newDocVer.trim() || "1.0");
      setPageVis(newDocVis);
      toast(`Added "${newDocTitle.trim()}"`);
    } finally {
      setCreatingDoc(false);
    }
  };

  const deleteDocument = async () => {
    const res = await fetch(`/api/pages/${encodeURIComponent(editSlug)}`, { method: "DELETE" });
    if (res.ok) {
      toast(`Deleted "${pageTitle || editSlug}"`);
      setEditSlug("readme");
      void loadPagesList();
    } else {
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      toast(d.error || "Could not delete document");
    }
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
      body: JSON.stringify({ name: uName, designation: uDesig, role: uRole, password: uPassword || undefined }),
    });
    if (res.ok) {
      setUName("");
      setUDesig("");
      setUPassword("");
      setUserDrawerOpen(false);
      invalidateDirectoryCache();
      toast("User added");
      void loadTab();
    } else {
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      toast(d.error || "Could not add user");
    }
  };

  const changeUserRole = async (u: UserRow, nextRole: StaffRole) => {
    if (u.role === nextRole) return;
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    if (res.ok) {
      toast(`${u.name} is now ${ROLE_LABELS[nextRole]}`);
      void loadTab();
    } else {
      toast("Could not update role");
    }
  };

  const setUserPassword = (u: UserRow) => {
    setPwModalUser(u);
    setPwModalValue(u.password_plain || "");
  };

  const saveUserPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwModalUser) return;
    const trimmed = pwModalValue.trim();
    if (trimmed.length < 4) {
      toast("Password must be at least 4 characters");
      return;
    }
    setPwModalSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${pwModalUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: trimmed }),
      });
      if (res.ok) {
        toast(`Password updated for ${pwModalUser.name}`);
        setPwModalUser(null);
        setPwModalValue("");
        void loadTab();
      } else {
        toast("Could not update password");
      }
    } catch {
      toast("Network error updating password");
    } finally {
      setPwModalSaving(false);
    }
  };

  const deleteUser = async (u: UserRow) => {
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, { method: "DELETE" });
      if (res.ok) {
        invalidateDirectoryCache();
        toast(`Deleted user ${u.name}`);
        void loadTab();
      } else {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        toast(d.error || "Could not delete user");
      }
    } catch {
      toast("Network error deleting user");
    }
  };

  const toggleUserActive = async (u: UserRow) => {
    const next = u.active !== 1;
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: next }),
      });
      if (res.ok) {
        invalidateDirectoryCache();
        toast(next ? `Restored access for ${u.name}` : `Revoked access for ${u.name}`);
        void loadTab();
      } else {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        toast(d.error || "Could not update user access");
      }
    } catch {
      toast("Network error updating user access");
    }
  };

  const updateGuestSetting = async (key: string, val: boolean) => {
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: val ? "true" : "false" }),
      });
      if (res.ok) {
        toast("Access policy updated");
      } else {
        if (key === "guest_downloads_enabled") setGuestDownloads(!val);
        if (key === "guest_software_catalog_visible") setGuestSoftware(!val);
        toast("Could not update access policy");
      }
    } catch {
      if (key === "guest_downloads_enabled") setGuestDownloads(!val);
      if (key === "guest_software_catalog_visible") setGuestSoftware(!val);
      toast("Network error updating access policy");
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

  const pendingClaimsCount = claimItems.filter((s) => s.status === "submitted").length;
  const pendingReportsCount = reportItems.filter((s) => s.status === "submitted").length;

  const consoleGroups: Array<{
    label: string;
    items: Array<{ id: string; label: string; count?: number }>;
  }> =
    role === "admin"
      ? [
          {
            label: "Inbox",
            items: [
              { id: "claims", label: "Pending Requests", count: pendingClaimsCount || undefined },
              ...(reportItems.length > 0
                ? [{ id: "reports", label: "Reports", count: pendingReportsCount || undefined }]
                : []),
              { id: "approvals", label: "Approvals Log" },
              { id: "moms", label: "MOMs" },
            ],
          },
          {
            label: "Content",
            items: [
              { id: "notices", label: "Notices" },
              { id: "pages", label: "Pages" },
              { id: "files", label: "Files" },
              { id: "tenders", label: "Tenders" },
            ],
          },
          {
            label: "Studio",
            items: [
              { id: "users", label: "Users & Passwords" },
              { id: "cvs", label: "CVs" },
              { id: "rooms", label: "Meeting Rooms" },
            ],
          },
          {
            label: "System",
            items: [
              { id: "problems", label: "Problems" },
              { id: "notes", label: "Review Notes" },
              { id: "activity", label: "Activity Log" },
            ],
          },
        ]
      : role === "studio_lead"
      ? [
          {
            label: "Inbox",
            items: [
              { id: "claims", label: "Pending Requests", count: pendingClaimsCount || undefined },
              { id: "approvals", label: "Approvals Log" },
              { id: "moms", label: "MOMs" },
            ],
          },
          {
            label: "Content",
            items: [
              { id: "notices", label: "Notices" },
              { id: "tenders", label: "Tenders" },
            ],
          },
        ]
      : role === "accounts"
      ? [
          {
            label: "Inbox",
            items: [
              { id: "claims", label: "Pending Requests", count: pendingClaimsCount || undefined },
              { id: "approvals", label: "Approvals Log" },
            ],
          },
          {
            label: "Content",
            items: [{ id: "tenders", label: "Tenders" }],
          },
        ]
      : [
          {
            label: "Content",
            items: [
              { id: "pages", label: "Pages" },
              { id: "files", label: "Files" },
            ],
          },
          {
            label: "System",
            items: [
              { id: "problems", label: "Problems" },
              { id: "notes", label: "Review Notes" },
            ],
          },
        ];

  return (
    <div className="container page-section">
      <div className="page-header no-print">
        <h1 className="page-title">Console</h1>
      </div>

      <div className="console-shell">
        <aside className="console-sidebar no-print" aria-label="Console sections" data-tour="console-sidebar">
          {consoleGroups.map((group) => (
            <div key={group.label} className="console-group">
              <div className="console-group-label">{group.label}</div>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`console-nav-item ${tab === item.id ? "active" : ""}`}
                  aria-current={tab === item.id ? "page" : undefined}
                  onClick={() => setTab(item.id)}
                >
                  <span>{item.label}</span>
                  {item.count ? <span className="console-action-count">{item.count}</span> : null}
                </button>
              ))}
            </div>
          ))}
        </aside>

        <div className="console-main">
          <div key={tab} className="tab-panel-enter">
      {tab === "claims" && (
        <section>
          <div className="section-head" style={{ flexWrap: "wrap", gap: 12 }}>
            <div className="row" style={{ gap: 16, flexWrap: "wrap" }}>
              <div style={{ width: 164 }}>
                <Select
                  value={subFilter}
                  onChange={setSubFilter}
                  options={[
                    { value: "", label: "All Statuses" },
                    { value: "submitted", label: "Submitted" },
                    { value: "under_review", label: "Under Review" },
                    { value: "approved", label: "Approved" },
                    { value: "needs_revision", label: "Needs Revision" },
                    { value: "settled", label: "Settled" },
                  ]}
                />
              </div>
              <div style={{ width: 164 }}>
                <Select
                  value={claimTypeFilter}
                  onChange={setClaimTypeFilter}
                  options={[
                    { value: "", label: "All Types" },
                    { value: "travel", label: "Reimbursement" },
                    { value: "leave", label: "Leave" },
                    { value: "handover", label: "Deboarding" },
                  ]}
                />
              </div>
            </div>
            <button type="button" className="btn btn-hairline btn-sm" onClick={exportCsv}>
              <Download size={14} strokeWidth={1.65} /> Export CSV
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ whiteSpace: "nowrap" }}><button type="button" className="sort-th" onClick={() => toggleSubSort("ref_no")}>Ref No. <SubSortIcon col="ref_no" /></button></th>
                  <th>Type</th>
                  <th><button type="button" className="sort-th" onClick={() => toggleSubSort("title")}>Title <SubSortIcon col="title" /></button></th>
                  <th><button type="button" className="sort-th" onClick={() => toggleSubSort("author_name")}>Author <SubSortIcon col="author_name" /></button></th>
                  <th>Status</th>
                  <th className="num" aria-label="Action" />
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
                    <td style={{ whiteSpace: "nowrap" }}>{s.ref_no}</td>
                    <td className="cell-sans muted">
                      {s.form_type === "travel"
                        ? s.payload?.reimbursementType === "food"
                          ? "Food Reimbursement"
                          : s.payload?.reimbursementType === "material"
                          ? "Material Reimbursement"
                          : "Travel Reimbursement"
                        : s.form_type === "leave"
                        ? "Leave"
                        : s.payload?.deboardingKind === "experience_letter"
                        ? "Experience Letter"
                        : s.payload?.deboardingKind === "checklist"
                        ? "Handover Checklist"
                        : "Deboarding"}
                    </td>
                    <td className="cell-sans" style={{ fontWeight: 500 }}>{s.title}</td>
                    <td className="cell-sans">{s.author_name}</td>
                    <td>
                      <span className={statusBadgeClass(s.status)} style={{ textTransform: "capitalize" }}>
                        {s.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="num" style={{ whiteSpace: "nowrap" }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${s.status === "submitted" || s.status === "under_review" ? "btn-ink" : "btn-ghost"}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          openByIndex(claimItems, idx);
                        }}
                      >
                        {s.status === "submitted" || s.status === "under_review" ? "Review" : "View"}
                      </button>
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
        <div className="card">
          <div className="row-between" style={{ marginBottom: 10 }}>
            <div className="section-label">Published Notices</div>
            <button type="button" className="btn btn-hairline btn-sm" onClick={() => setNoticeDrawerOpen(true)}>
              <Plus size={14} strokeWidth={1.65} /> Add Notice
            </button>
          </div>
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

          <Drawer open={noticeDrawerOpen} onClose={() => setNoticeDrawerOpen(false)} title="Publish Notice">
            <form onSubmit={(e) => void publishNotice(e)} className="stack-md">
              <label className="field">
                <span className="field-label">Title</span>
                <input required className="input-box" value={nTitle} onChange={(e) => setNTitle(e.target.value)} />
              </label>
              <AutoGrowTextarea label="Message" required rows={5} value={nBody} onChange={setNBody} />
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
                  className={`btn btn-sm ${nPinned ? "btn-accent-outline" : "btn-hairline"}`}
                >
                  <Pin size={14} strokeWidth={1.65} fill={nPinned ? "currentColor" : "none"} />
                  <span>{nPinned ? "Pinned" : "Pin"}</span>
                </button>
                <div className="row" style={{ gap: 8 }}>
                  <button type="button" className="btn btn-hairline btn-sm" onClick={() => setNoticeDrawerOpen(false)}>
                    Cancel
                  </button>
                  <FloodButton type="submit" size="sm">Publish</FloodButton>
                </div>
              </div>
            </form>
          </Drawer>
        </div>
      )}

      {tab === "pages" && (
        <>
          <form onSubmit={(e) => void savePage(e)} className="card stack-md">
            <div className="row-between">
              <div className="section-label">Document Editor</div>
              <button
                type="button"
                className="btn btn-hairline btn-sm"
                onClick={() => {
                  setNewDocTitle("");
                  setNewDocSlug("");
                  setNewDocVer("1.0");
                  setNewDocVis("employee");
                  setNewDocOpen(true);
                }}
              >
                <Plus size={14} strokeWidth={1.65} /> Add Document
              </button>
            </div>
            <div className="grid-2">
              <Select label="Document" value={editSlug} onChange={setEditSlug} options={pageOptions} />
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
            <div className="tabular muted text-xs">
              URL:{" "}
              <a
                href={CORE_PAGE_ROUTES[editSlug] || `/docs/${editSlug}`}
                target="_blank"
                rel="noreferrer"
                className="link-underline"
                style={{ color: "var(--ink)" }}
              >
                {CORE_PAGE_ROUTES[editSlug] || `/docs/${editSlug}`}
              </a>
            </div>
            <AutoGrowTextarea
              label="Content (Markdown)"
              required
              rows={14}
              className="tabular"
              value={pageContent}
              onChange={setPageContent}
            />
            <div className="row-between">
              <div>
                {!CORE_PAGE_ROUTES[editSlug] && (
                  <HoldToConfirmButton
                    label="Hold to Delete"
                    confirmLabel="Deleting..."
                    durationMs={900}
                    onConfirm={() => void deleteDocument()}
                  />
                )}
              </div>
              <FloodButton type="submit" size="sm">Save Document</FloodButton>
            </div>
          </form>

          <Drawer open={newDocOpen} onClose={() => setNewDocOpen(false)} title="Add Document">
            <form onSubmit={(e) => void createDocument(e)} className="stack-md">
              <label className="field">
                <span className="field-label">Document Title</span>
                <input
                  required
                  className="input-box"
                  placeholder="e.g. Site Safety Guidelines"
                  value={newDocTitle}
                  onChange={(e) => {
                    setNewDocTitle(e.target.value);
                    setNewDocSlug(slugifyDocTitle(e.target.value));
                  }}
                />
              </label>
              <label className="field">
                <span className="field-label">URL Slug</span>
                <input
                  required
                  className="input-box tabular"
                  placeholder="site-safety-guidelines"
                  value={newDocSlug}
                  onChange={(e) => setNewDocSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))}
                />
              </label>
              <div className="grid-2">
                <Select
                  label="Audience"
                  value={newDocVis}
                  onChange={(v) => setNewDocVis(v as "guest" | "employee")}
                  options={[
                    { value: "guest", label: "Public" },
                    { value: "employee", label: "Staff Only" },
                  ]}
                />
                <label className="field">
                  <span className="field-label">Revision</span>
                  <input
                    className="input-box tabular"
                    value={newDocVer}
                    onChange={(e) => setNewDocVer(e.target.value)}
                  />
                </label>
              </div>
              <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="btn btn-hairline btn-sm" onClick={() => setNewDocOpen(false)}>
                  Cancel
                </button>
                <FloodButton type="submit" size="sm" loading={creatingDoc}>
                  {creatingDoc ? "Creating..." : "Create Document"}
                </FloodButton>
              </div>
            </form>
          </Drawer>
        </>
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
                  { value: "standard", label: "Archicad Standards (Architecture)" },
                  { value: "reference", label: "Documentation Standards (Architecture)" },
                  { value: "quantity", label: "BOQ (Engineering)" },
                  { value: "compliance", label: "Data Sheets (Engineering)" },
                  { value: "graphics_standards", label: "Graphics Standards (Graphics)" },
                  { value: "graphics_social", label: "Instagram Templates (Graphics)" },
                  { value: "ai_resource", label: "Prompt Bank (Software & AI)" },
                  { value: "tender", label: "Documents to Apply / Vendor List (Tenders)" },
                  { value: "misc", label: "Misc" },
                  { value: "template", label: "Blank Format (Formats)" },
                  { value: "form_template", label: "Blank Form (Work)" },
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
                        {/\.(pdf|csv|tsv|zip|png|jpe?g|webp|gif|svg|bmp|txt|md|json|xml|yml|yaml|log)$/i.test(f.original_name || f.title) && (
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

          <div className="row-between">
            <div className="section-label">Studio Accounts</div>
            <button type="button" className="btn btn-hairline btn-sm" onClick={() => setUserDrawerOpen(true)}>
              <Plus size={14} strokeWidth={1.65} /> Add User
            </button>
          </div>

          <Drawer open={userDrawerOpen} onClose={() => setUserDrawerOpen(false)} title="Add Studio Account">
            <form onSubmit={(e) => void addUser(e)} className="stack-md">
              <label className="field">
                <span className="field-label">Full Name</span>
                <input required className="input-box" value={uName} onChange={(e) => setUName(e.target.value)} placeholder="e.g. Aarav" />
              </label>
              <label className="field">
                <span className="field-label">Designation</span>
                <input className="input-box" value={uDesig} onChange={(e) => setUDesig(e.target.value)} placeholder="e.g. Architect" />
              </label>
              <div className="grid-2">
                <Select
                  label="Role"
                  value={uRole}
                  onChange={(v) => setURole(v as StaffRole)}
                  options={STAFF_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
                />
                <label className="field">
                  <span className="field-label">Password (default 1234)</span>
                  <input type="text" className="input-box" value={uPassword} onChange={(e) => setUPassword(e.target.value)} placeholder="1234" />
                </label>
              </div>
              <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="btn btn-hairline btn-sm" onClick={() => setUserDrawerOpen(false)}>
                  Cancel
                </button>
                <FloodButton type="submit" size="sm">Add User</FloodButton>
              </div>
            </form>
          </Drawer>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th style={{ minWidth: 150 }}>Role</th>
                  <th>Password</th>
                  <th>Access</th>
                  <th>Last Seen</th>
                  <th className="num" aria-label="Manage" />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const shown = Boolean(revealedPw[u.id]);
                  return (
                    <tr key={u.id} style={{ opacity: u.active === 1 ? 1 : 0.52 }}>
                      <td className="cell-sans" style={{ fontWeight: 500 }}>{u.name}</td>
                      <td>
                        <Select
                          value={u.role}
                          onChange={(v) => void changeUserRole(u, v as StaffRole)}
                          options={STAFF_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
                        />
                      </td>
                      <td>
                        <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                          <span className="tabular text-xs" style={{ minWidth: 56 }}>
                            {shown ? u.password_plain || "—" : u.password_plain ? "••••" : "—"}
                          </span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            aria-label={shown ? "Hide password" : "Show password"}
                            onClick={() => setRevealedPw((prev) => ({ ...prev, [u.id]: !shown }))}
                          >
                            {shown ? <EyeOff size={13} strokeWidth={1.65} /> : <Eye size={13} strokeWidth={1.65} />}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => void setUserPassword(u)}
                          >
                            Set
                          </button>
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${u.active === 1 ? "badge-ok" : "badge-danger"}`}>
                          {u.active === 1 ? "Active" : "Revoked"}
                        </span>
                      </td>
                      <td className="muted">{formatDate(u.last_seen_at)}</td>
                      <td className="num">
                        <div className="row" style={{ gap: 6, justifyContent: "flex-end", flexWrap: "nowrap" }}>
                          <button
                            type="button"
                            className={`btn btn-sm ${u.active === 1 ? "btn-danger-outline" : "btn-hairline"}`}
                            onClick={() => void toggleUserActive(u)}
                          >
                            {u.active === 1 ? "Revoke" : "Restore"}
                          </button>
                          {u.active !== 1 && (
                            <HoldToConfirmButton
                              label="Delete"
                              confirmLabel="Hold..."
                              durationMs={900}
                              onConfirm={() => void deleteUser(u)}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "approvals" && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Approved By</th>
                <th>Action</th>
                <th>Ref</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {approvalLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="muted" style={{ padding: 24, textAlign: "center" }}>
                    No executed approvals recorded yet.
                  </td>
                </tr>
              ) : (
                approvalLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="muted tabular">{formatDateTime(l.created_at)}</td>
                    <td>{l.actor_email.includes("@") ? l.actor_email.split("@")[0] : l.actor_email}</td>
                    <td className="tabular">{l.action.replace(/_/g, " ")}</td>
                    <td className="tabular" style={{ whiteSpace: "nowrap" }}>{l.entity_id}</td>
                    <td className="cell-sans">{l.summary}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "cvs" && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Designation</th>
                <th>Updated</th>
                <th>Word File</th>
                <th style={{ textAlign: "right" }}>Download</th>
              </tr>
            </thead>
            <tbody>
              {cvs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="muted" style={{ padding: 24, textAlign: "center" }}>
                    No CVs have been sent yet.
                  </td>
                </tr>
              ) : (
                cvs.map((c) => (
                  <tr key={c.user_id}>
                    <td className="cell-sans">{c.name}</td>
                    <td className="cell-sans muted">{c.designation || "—"}</td>
                    <td className="muted tabular">{formatDateTime(c.updated_at)}</td>
                    <td className="cell-sans">{c.has_docx ? c.docx_filename : "Not yet sent as Word"}</td>
                    <td style={{ textAlign: "right" }}>
                      {c.has_docx ? (
                        <a
                          href={`/api/cv/${c.user_id}/download`}
                          className="btn btn-word btn-sm"
                        >
                          Download .docx
                        </a>
                      ) : (
                        <span className="muted text-xs">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "problems" && (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>From</th>
                  <th>Page</th>
                  <th>Problem</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {problems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="muted" style={{ padding: 24, textAlign: "center" }}>
                      No problem reports yet.
                    </td>
                  </tr>
                ) : (
                  problems.map((p) => (
                    <tr key={p.id}>
                      <td className="muted tabular" style={{ whiteSpace: "nowrap" }}>{formatDateTime(p.created_at)}</td>
                      <td className="cell-sans" style={{ whiteSpace: "nowrap" }}>{p.author_name || "Unknown"}</td>
                      <td className="tabular muted text-xs" style={{ whiteSpace: "nowrap" }}>{p.route}</td>
                      <td className="cell-sans" style={{ maxWidth: 360 }}>{p.description}</td>
                      <td>
                        <span className={`badge ${p.status === "resolved" ? "badge-ok" : ""}`}>
                          {p.status === "resolved" ? "Resolved" : "Open"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                          {p.has_screenshot && (
                            <button
                              type="button"
                              className="btn btn-hairline btn-sm"
                              onClick={() =>
                                setPreviewProblem({
                                  id: p.id,
                                  author_name: p.author_name,
                                  route: p.route,
                                  description: p.description,
                                })
                              }
                            >
                              Screenshot
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-hairline btn-sm"
                            onClick={async () => {
                              const next = p.status === "resolved" ? "open" : "resolved";
                              const r = await fetch(`/api/problems/${p.id}`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ status: next }),
                              });
                              if (r.ok) {
                                toast(next === "resolved" ? "Marked resolved" : "Reopened");
                                void loadTab();
                              }
                            }}
                          >
                            {p.status === "resolved" ? "Reopen" : "Resolve"}
                          </button>
                          <HoldToConfirmButton
                            label="Delete"
                            confirmLabel="Hold to delete"
                            onConfirm={async () => {
                              const r = await fetch(`/api/problems/${p.id}`, { method: "DELETE" });
                              if (r.ok) {
                                toast("Report deleted");
                                void loadTab();
                              }
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <Modal
            open={Boolean(previewProblem)}
            onClose={() => setPreviewProblem(null)}
            title={previewProblem ? `Problem Screenshot — ${previewProblem.author_name}` : ""}
            subtitle={previewProblem ? `Page: ${previewProblem.route}` : undefined}
          >
            {previewProblem && (
              <div className="stack-md">
                <p className="text-sm secondary" style={{ whiteSpace: "pre-wrap" }}>
                  {previewProblem.description}
                </p>
                <div style={{ border: "1px solid var(--hairline)", padding: 8, background: "var(--surface)" }}>
                  <img
                    src={`/api/problems/${previewProblem.id}/screenshot`}
                    alt="User problem screenshot"
                    style={{ maxWidth: "100%", maxHeight: "65vh", display: "block", margin: "0 auto", objectFit: "contain" }}
                  />
                </div>
              </div>
            )}
          </Modal>
        </>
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
                  <td>{l.actor_email.includes("@") ? l.actor_email.split("@")[0] : l.actor_email}</td>
                  <td>{l.action}</td>
                  <td className="cell-sans">{l.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "notes" && (
        <section className="stack-md">
          <div className="row-between">
            <span className="section-label">UI Review Notes</span>
            <div className="row" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn btn-hairline btn-sm"
                disabled={devNotes.length === 0}
                onClick={async () => {
                  const grouped = new Map<string, DevNoteRow[]>();
                  for (const n of devNotes) {
                    const list = grouped.get(n.route) || [];
                    list.push(n);
                    grouped.set(n.route, list);
                  }
                  const lines: string[] = ["# UI Review Notes"];
                  for (const [route, items] of grouped.entries()) {
                    lines.push(`\n## ${route}`);
                    items.forEach((it, idx) => {
                      const textPart = it.text ? ` ("${it.text}")` : "";
                      lines.push(`${idx + 1}. [${it.author_name}] \`${it.selector}\`${textPart}`);
                      lines.push(`   - Note: ${it.note}`);
                    });
                  }
                  const ok = await copyTextToClipboard(lines.join("\n"));
                  toast(ok ? "Copied all review notes" : "Could not copy notes");
                }}
              >
                Copy All
              </button>
              {devNotes.length > 0 && (
                <HoldToConfirmButton
                  label="Clear All"
                  confirmLabel="Hold..."
                  durationMs={900}
                  onConfirm={async () => {
                    const r = await fetch("/api/dev-notes", { method: "DELETE" });
                    if (r.ok) {
                      setDevNotes([]);
                      toast("Cleared review notes");
                    } else {
                      toast("Could not clear review notes");
                    }
                  }}
                />
              )}
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Author</th>
                  <th>Page / Element</th>
                  <th>Note</th>
                  <th className="num" aria-label="Delete" />
                </tr>
              </thead>
              <tbody>
                {devNotes.length === 0 && (
                  <tr>
                    <td colSpan={5} className="muted">
                      No review notes submitted yet. Press Ctrl+D anywhere on the portal to add notes.
                    </td>
                  </tr>
                )}
                {devNotes.map((n) => (
                  <tr key={n.id}>
                    <td className="muted" style={{ whiteSpace: "nowrap" }}>{formatDateTime(n.created_at)}</td>
                    <td className="cell-sans">
                      <div style={{ fontWeight: 500 }}>{n.author_name}</div>
                    </td>
                    <td className="cell-sans" style={{ maxWidth: 320 }}>
                      <div className="tabular text-xs" style={{ color: "var(--accent)" }}>{n.route}</div>
                      <div className="tabular muted text-xs ellipsis" data-tip={n.selector}>{n.selector}</div>
                      {n.text && <div className="muted text-xs ellipsis">&ldquo;{n.text}&rdquo;</div>}
                    </td>
                    <td className="cell-sans">{n.note}</td>
                    <td className="num">
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        aria-label="Delete review note"
                        onClick={async () => {
                          const r = await fetch(`/api/dev-notes?id=${n.id}`, { method: "DELETE" });
                          if (r.ok) setDevNotes((prev) => prev.filter((x) => x.id !== n.id));
                        }}
                      >
                        <Trash2 size={14} strokeWidth={1.65} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
          </div>
        </div>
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
                        className="btn btn-danger-outline btn-sm"
                        disabled={savingDecision}
                        onClick={() => void applyDecision("needs_revision")}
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

      <Modal
        open={Boolean(pwModalUser)}
        onClose={() => {
          setPwModalUser(null);
          setPwModalValue("");
        }}
        title={pwModalUser ? `Set Password — ${pwModalUser.name}` : "Set Password"}
      >
        {pwModalUser && (
          <form onSubmit={(e) => void saveUserPassword(e)} className="stack-md">
            <label className="field">
              <span className="field-label">New Password (min 4 characters)</span>
              <input
                type="text"
                required
                minLength={4}
                className="input-box"
                value={pwModalValue}
                onChange={(e) => setPwModalValue(e.target.value)}
                placeholder="Enter new password"
              />
            </label>
            <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                className="btn btn-hairline btn-sm"
                onClick={() => {
                  setPwModalUser(null);
                  setPwModalValue("");
                }}
              >
                Cancel
              </button>
              <FloodButton type="submit" size="sm" loading={pwModalSaving}>
                {pwModalSaving ? "Saving..." : "Save Password"}
              </FloodButton>
            </div>
          </form>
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
