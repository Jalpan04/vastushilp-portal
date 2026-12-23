import { BackLink } from "@/components/ui/BackLink";
import { FileLibraryView } from "@/components/features/FileLibraryView";

export default function ProjectReportFormatPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/formats" />

      <div className="page-header">
        <h1 className="page-title">Project Report</h1>
      </div>

      <FileLibraryView category="template" fixedSubcategory="Project Report" title="Reference & Package Files" />
    </div>
  );
}
