import React from "react";

interface PrintHeaderProps {
  docTitle: string;
  refNo?: string;
  date?: string;
  submittedBy?: string;
}

export function VssPrintFrame() {
  return (
    <div className="vss-print-frame" aria-hidden="true">
      <div className="vss-print-frame-inner">
        <img src="/brand/sangath-sun-red.png" alt="VSS" className="vss-print-logo" />
        <div className="vss-print-frame-footer">VASTUSHILPA SANGATH LLP</div>
      </div>
    </div>
  );
}

export function VssPrintSheet({
  children,
  landscape = false,
}: {
  children: React.ReactNode;
  landscape?: boolean;
}) {
  return (
    <div className={landscape ? "print-only vss-print-landscape" : "print-only"}>
      <VssPrintFrame />
      <table className="vss-print-table">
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
            <td>{children}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function PrintHeader({ docTitle, refNo, date, submittedBy }: PrintHeaderProps) {
  return (
    <>
      <div className="print-only">
        <VssPrintFrame />
      </div>
      <div className="print-only" style={{ textAlign: "center", marginBottom: 14 }}>
        <div className="vss-sheet-firm">VASTUSHILPA SANGATH LLP</div>
        <div className="vss-sheet-title">{docTitle}</div>
        {(refNo || date || submittedBy) && (
          <div className="tabular" style={{ fontSize: "8.5pt", color: "#525252", marginTop: 4 }}>
            {[refNo ? `Ref: ${refNo}` : "", date, submittedBy].filter(Boolean).join(" | ")}
          </div>
        )}
      </div>
    </>
  );
}

export function PrintSignoff({
  labels = ["Prepared By", "Team Leader", "Authorised By"],
}: {
  labels?: string[];
}) {
  return (
    <div className="print-only print-signoff">
      {labels.map((label) => (
        <div key={label}>
          <div style={{ height: 24 }} />
          <div style={{ borderTop: "1px solid #000", paddingTop: 4 }}>{label}</div>
        </div>
      ))}
    </div>
  );
}
