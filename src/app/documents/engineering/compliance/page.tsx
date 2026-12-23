import { BackLink } from "@/components/ui/BackLink";
import { FileLibraryView } from "@/components/features/FileLibraryView";

export default function EngineeringCompliancePage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/documents/engineering" />
      <div className="page-header">
        <h1 className="page-title">Data Sheets</h1>
      </div>
      <FileLibraryView category="compliance" />
    </div>
  );
}
