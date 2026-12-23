"use client";

import React, { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { FloodButton } from "@/components/ui/Button";
import { HairlineFigure } from "@/components/ui/HairlineFigure";
import { FileLibraryView } from "@/components/features/FileLibraryView";
import { DOCUMENTS_LINKS, SectionNav } from "@/components/features/SectionNav";
import { formatCurrency, formatDate } from "@/lib/format";

interface TenderRow {
  id: number;
  tender_ref: string;
  project_name: string;
  title: string;
  due_date: string;
  estimated_value: number;
  vendor_name: string;
  status: string;
  notes: string;
}

export default function TendersDocsPage() {
  const { user, openSignIn } = useAuth();
  const [tenders, setTenders] = useState<TenderRow[]>([]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/tenders", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { tenders: [] }))
      .then((d: { tenders?: TenderRow[] }) => setTenders(d.tenders || []))
      .catch(() => {});
  }, [user]);

  return (
    <div className="container page-section">
      <div className="page-header">
        <h1 className="page-title">Tenders</h1>
      </div>
      <SectionNav links={DOCUMENTS_LINKS} />

      {!user ? (
        <div className="access-gate">
          <div className="row" style={{ marginBottom: 10 }}>
            <Lock size={18} strokeWidth={1.65} />
            <h2>Employee Access Required</h2>
          </div>
          <p className="secondary text-sm" style={{ marginBottom: 16 }}>
            Sign in with your studio email to view active tender packages and documents.
          </p>
          <FloodButton size="sm" onClick={openSignIn}>Sign In</FloodButton>
        </div>
      ) : (
        <div className="stack-lg">
          {tenders.length === 0 ? (
            <div className="empty-state">
              <HairlineFigure variant="grid" size={124} />
              <div>No tender packages logged yet.</div>
            </div>
          ) : (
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
                </tr>
              </thead>
              <tbody>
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
                    <td>
                      <span className={`badge ${t.status === "Awarded" ? "badge-ok" : t.status === "Evaluation" ? "badge-warn" : ""}`}>
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}

          <FileLibraryView category="tender" title="Tender Documents" />
        </div>
      )}
    </div>
  );
}
