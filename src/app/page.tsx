"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Pin } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Modal } from "@/components/ui/Modal";
import { HairlineFigure } from "@/components/ui/HairlineFigure";
import { StudioCalendar } from "@/components/features/StudioCalendar";
import { FORM_ROUTE, formatDate } from "@/lib/format";

interface Announcement {
  id: number;
  title: string;
  body: string;
  category: string;
  pinned: number;
  visibility: "public" | "employee";
  created_at: string;
}

interface DashboardData {
  signedIn: boolean;
  scheduleLabel: "Today" | "Tomorrow";
  scheduleBookings: Array<{
    id: number;
    title: string;
    start_at: string;
    end_at: string;
    room_name: string;
  }>;
  needsRevision: Array<{
    id: number;
    ref_no: string;
    form_type: string;
    title: string;
    revision_note: string;
  }>;
  pendingSigns: Array<{
    id: number;
    ref_no: string;
    title: string;
    author_name: string;
  }>;
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function formatTodayLine(): string {
  return new Date()
    .toLocaleDateString("en-GB", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    .toUpperCase();
}

function formatShortDate(iso: string): string {
  const full = formatDate(iso);
  return full.replace(/\s+\d{4}$/, "");
}

export default function HomePage() {
  const { role, user } = useAuth();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [dash, setDash] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeNotice, setActiveNotice] = useState<Announcement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, dRes] = await Promise.all([
        fetch("/api/announcements", { cache: "no-store" }),
        fetch("/api/dashboard", { cache: "no-store" }),
      ]);
      if (aRes.ok) {
        const aData = (await aRes.json()) as { announcements: Announcement[] };
        setAnnouncements(aData.announcements || []);
      }
      if (dRes.ok) {
        setDash((await dRes.json()) as DashboardData);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, role]);

  const firstName = user ? user.name.split(" ")[0] : "";
  const needsRevision = dash?.needsRevision || [];
  const pendingSigns = dash?.pendingSigns || [];
  const scheduleBookings = dash?.scheduleBookings || [];
  const scheduleLabel = dash?.scheduleLabel || "Today";
  const pinnedCount = announcements.filter((a) => a.pinned === 1).length;

  const leadNotice = announcements[0] || null;
  const secondaryNotices = announcements.slice(1, 3);
  const extraNotices = announcements.slice(3);

  const now = new Date();
  const localYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const nowHhMm = `${localYmd}T${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const nextUpcomingId = scheduleBookings.find((b) => b.end_at > nowHhMm)?.id;

  return (
    <div className="home-surface">
      <div className="container home-sections">
        {/* Band 1: Clean Masthead with Prominent Tabular Date */}
        <header className="home-masthead">
          <div className="home-masthead-left">
            <div className="home-mask-wrap">
              <h1 className="home-mask-title">
                {user ? `${getGreeting()}, ${firstName}` : "Studio Notices"}
              </h1>
            </div>
          </div>
          <div className="home-masthead-right">
            <span
              className="tabular"
              style={{ fontSize: "1.35rem", fontWeight: 400, letterSpacing: "-0.02em", color: "var(--ink)" }}
            >
              {formatTodayLine()}
            </span>
          </div>
        </header>

        {/* Band 2: Guest Onboarding Strip OR Slim Action Strips */}
        {!user && (
          <section className="welcome-strip">
            <div>
              <div style={{ fontWeight: 500, fontSize: "0.9375rem" }}>New to the studio?</div>
              <p className="secondary text-sm">Start with the Day-1 checklist or download your internship paperwork.</p>
            </div>
            <div className="row">
              <Link href="/onboarding" className="btn btn-ink btn-sm">Onboarding</Link>
              <Link href="/internship" className="btn btn-hairline btn-sm">Internship Format</Link>
            </div>
          </section>
        )}

        {dash?.signedIn && (needsRevision.length > 0 || pendingSigns.length > 0) && (
          <section className="stack-xs">
            {needsRevision.map((f) => (
              <div key={`rev-${f.id}`} className="action-strip">
                <div className="row" style={{ gap: 10, minWidth: 0 }}>
                  <span className="notice-dot" />
                  <span className="text-sm ellipsis" data-tip={`${f.title} — needs revision`}>
                    <strong style={{ fontWeight: 500 }}>{f.title}</strong>
                    <span className="muted"> — needs revision</span>
                  </span>
                </div>
                <Link
                  href={`${FORM_ROUTE[f.form_type] || "/work"}?edit=${f.id}`}
                  className="btn btn-accent btn-sm"
                >
                  <span className="btn-accent-fill" aria-hidden="true" />
                  Fix
                </Link>
              </div>
            ))}

            {pendingSigns.map((ps) => (
              <div key={`sig-${ps.id}`} className="action-strip">
                <div className="row" style={{ gap: 10, minWidth: 0 }}>
                  <span className="notice-dot" />
                  <span className="text-sm ellipsis" data-tip={`${ps.author_name} — ${ps.title} awaiting your signature`}>
                    <strong style={{ fontWeight: 500 }}>{ps.author_name}</strong>
                    <span className="muted"> — {ps.title} awaiting your signature</span>
                  </span>
                </div>
                <Link href={`/submissions?inspect=${ps.id}`} className="btn btn-hairline btn-sm" style={{ background: "var(--bg)" }}>
                  Sign
                </Link>
              </div>
            ))}
          </section>
        )}

        {/* Band 3: All Active Announcements (Asymmetric Lead + Grid, auto-expires in 2 days or at dated expiry) */}
        <section className="stack-sm">
          <div className="section-label">Announcements</div>

          {loading ? (
            <div className="home-grid-7-5" aria-hidden="true">
              <div className="home-col-7">
                <div className="notice-lead-card" style={{ cursor: "default", minHeight: 168 }}>
                  <div className="stack-sm">
                    <div className="skeleton-bar" />
                    <div className="skeleton-bar short" />
                  </div>
                  <div className="skeleton-bar short" />
                </div>
              </div>
              <div className="home-col-5">
                {[0, 1].map((i) => (
                  <div key={i} className="notice-compact-card" style={{ cursor: "default" }}>
                    <div className="skeleton-bar" />
                    <div className="skeleton-bar short" />
                  </div>
                ))}
              </div>
            </div>
          ) : leadNotice ? (
            <div className="stack-md">
              <div className="home-grid-7-5">
                <div className="home-col-7">
                  <button
                    type="button"
                    onClick={() => setActiveNotice(leadNotice)}
                    className="notice-lead-card"
                  >
                    <div className="stack-sm">
                      <div className="row" style={{ gap: 8, flexWrap: "nowrap", alignItems: "flex-start" }}>
                        {leadNotice.pinned === 1 && (
                          <Pin size={14} strokeWidth={1.65} style={{ color: "var(--accent)", flexShrink: 0, marginTop: 4 }} />
                        )}
                        <h2 style={{ fontSize: "1.18rem", fontWeight: 500, lineHeight: 1.3, textWrap: "balance" }}>
                          {leadNotice.title}
                        </h2>
                      </div>
                      <p className="secondary text-sm" style={{ lineHeight: 1.6 }}>
                        {leadNotice.body}
                      </p>
                    </div>
                    <div className="row-between" style={{ width: "100%", paddingTop: 8, borderTop: "1px solid var(--hairline)" }}>
                      <span className="tabular muted text-xs">
                        {leadNotice.category} · {formatShortDate(leadNotice.created_at)}
                      </span>
                      <span className="row text-xs" style={{ gap: 4, fontWeight: 500 }}>
                        Open <ArrowRight size={13} strokeWidth={1.65} />
                      </span>
                    </div>
                  </button>
                </div>

                {secondaryNotices.length > 0 && (
                  <div className="home-col-5">
                    {secondaryNotices.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setActiveNotice(a)}
                        className="notice-compact-card"
                      >
                        <div className="text-sm" style={{ fontWeight: 500, lineHeight: 1.35, textWrap: "balance" }}>
                          {a.title}
                        </div>
                        <div className="row-between" style={{ width: "100%" }}>
                          <span className="tabular muted text-xs">{a.category}</span>
                          <span className="tabular muted text-xs">{formatShortDate(a.created_at)}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {extraNotices.length > 0 && (
                <div className="grid-3" style={{ gap: 16 }}>
                  {extraNotices.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setActiveNotice(a)}
                      className="notice-compact-card"
                    >
                      <div className="text-sm" style={{ fontWeight: 500, lineHeight: 1.35, textWrap: "balance" }}>
                        {a.title}
                      </div>
                      <div className="row-between" style={{ width: "100%" }}>
                        <span className="tabular muted text-xs">{a.category}</span>
                        <span className="tabular muted text-xs">{formatShortDate(a.created_at)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="empty-state" style={{ padding: "28px 20px" }}>
              <HairlineFigure variant="sheets" size={96} />
              <p className="muted text-sm">No active announcements.</p>
            </div>
          )}
        </section>

        {/* Band 4: 2/3 Studio Calendar + 1/3 Meetings Side-by-Side */}
        <section className="home-grid-8-4">
          <div className="home-col-8">
            <StudioCalendar />
          </div>

          <div className="home-col-4 stack-sm">
            <div className="row-between">
              <div className="section-label">{scheduleLabel}&rsquo;s Meetings</div>
              <Link href="/meetings" className="link-underline text-xs secondary">All Meetings</Link>
            </div>
            <div className="card studio-cal-fixed-h" style={{ padding: 0, overflowY: "auto" }}>
              {!dash?.signedIn ? (
                <div className="muted text-sm" style={{ padding: 20 }}>
                  Sign in to view your scheduled meetings.
                </div>
              ) : scheduleBookings.length === 0 ? (
                <div className="empty-state" style={{ padding: "32px 20px", border: 0 }}>
                  <HairlineFigure variant="elevation" size={92} />
                  <div className="muted text-sm">
                    No meetings scheduled for {scheduleLabel.toLowerCase()}.
                  </div>
                </div>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: 92 }}>Time</th>
                      <th>Meeting</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scheduleBookings.map((b) => {
                      const isNext = b.id === nextUpcomingId;
                      return (
                        <tr
                          key={b.id}
                          className="meetings-row"
                          style={{
                            background: isNext ? "var(--surface)" : undefined,
                          }}
                        >
                          <td
                            className="tabular"
                            style={{
                              fontWeight: isNext ? 500 : 400,
                              color: isNext ? "var(--accent)" : undefined,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {b.start_at.slice(11, 16)}–{b.end_at.slice(11, 16)}
                          </td>
                          <td className="cell-sans">
                            <div style={{ fontWeight: 500 }}>{b.title}</div>
                            <div className="muted text-xs">{b.room_name}</div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </section>
      </div>

      <Modal
        open={Boolean(activeNotice)}
        onClose={() => setActiveNotice(null)}
        title={activeNotice?.title || ""}
        subtitle={
          activeNotice
            ? `${activeNotice.category} · ${formatDate(activeNotice.created_at)}`
            : undefined
        }
        footer={
          activeNotice && (() => {
            const c = activeNotice.category.toLowerCase();
            const t = activeNotice.title.toLowerCase();
            const link =
              c.includes("software") || t.includes("template")
                ? { href: "/library/architecture/archicad-standards", label: "Open Standards" }
                : t.includes("reimbursement") || t.includes("claim")
                ? { href: "/work/reimbursement", label: "Open Reimbursement" }
                : t.includes("review") || t.includes("meeting")
                ? { href: "/meetings", label: "Open Meetings" }
                : null;
            return (
              <div className="row-between" style={{ width: "100%" }}>
                {link ? (
                  <Link href={link.href} onClick={() => setActiveNotice(null)} className="btn btn-ink btn-sm">
                    {link.label}
                  </Link>
                ) : (
                  <span />
                )}
                <button type="button" className="btn btn-hairline btn-sm" onClick={() => setActiveNotice(null)}>
                  Close
                </button>
              </div>
            );
          })()
        }
      >
        {activeNotice && (
          <p className="secondary text-sm" style={{ whiteSpace: "pre-line", lineHeight: 1.65 }}>
            {activeNotice.body}
          </p>
        )}
      </Modal>
    </div>
  );
}
