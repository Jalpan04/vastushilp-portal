import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FileLibraryView } from "@/components/features/FileLibraryView";

export default function GraphicsStandardsSubPage() {
  return (
    <div className="container page-section">
      <div className="no-print" style={{ marginBottom: 12 }}>
        <Link href="/documents/graphics" className="link-underline muted text-xs row" style={{ gap: 5, display: "inline-flex" }}>
          <ArrowLeft size={13} strokeWidth={1.65} /> Back
        </Link>
      </div>
      <div className="page-header">
        <h1 className="page-title">Graphics Standards</h1>
      </div>
      <FileLibraryView category="graphics_standards" showVersion />
    </div>
  );
}
