import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { FileLibraryView } from "@/components/features/FileLibraryView";

const SITE_REPORT_FILES = [
  {
    title: "Keynote Format (.key)",
    filename: "Project_Site_Visit_Report_VSS.key",
    href: "/templates/Project_Site_Visit_Report_VSS.key",
    meta: "Apple Keynote · 4.2 MB",
  },
  {
    title: "PowerPoint Format (.ppt)",
    filename: "Project_Site_Visit_Report_VSS.ppt",
    href: "/templates/Project_Site_Visit_Report_VSS.ppt",
    meta: "Microsoft PowerPoint · 3.0 MB",
  },
];

export default function SiteReportFormatPage() {
  return (
    <div className="container page-section">
      <div className="no-print" style={{ marginBottom: 12 }}>
        <Link href="/formats" className="link-underline muted text-xs row" style={{ gap: 5, display: "inline-flex" }}>
          <ArrowLeft size={13} strokeWidth={1.65} /> Back
        </Link>
      </div>

      <div className="page-header">
        <h1 className="page-title">Site Report</h1>
      </div>

      <div className="stack-lg">
        <div className="grid-2">
          {SITE_REPORT_FILES.map((file) => (
            <a
              key={file.filename}
              href={file.href}
              download={file.filename}
              className="card card-interactive form-hub-card"
            >
              <div className="stack-xs">
                <h2 style={{ fontSize: "1.35rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.2 }}>
                  {file.title}
                </h2>
                <span className="tabular muted text-xs">{file.filename}</span>
              </div>
              <div className="row-between">
                <span className="tabular muted text-xs">{file.meta}</span>
                <Download size={16} strokeWidth={1.65} className="form-hub-arrow" />
              </div>
            </a>
          ))}
        </div>

        <FileLibraryView category="template" fixedSubcategory="Site Report" title="Reference & Format Files" />
      </div>
    </div>
  );
}
