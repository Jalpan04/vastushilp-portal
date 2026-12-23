import { BackLink } from "@/components/ui/BackLink";
import { FileLibraryView } from "@/components/features/FileLibraryView";

export default function EngineeringQuantityPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/documents/engineering" />
      <div className="page-header">
        <h1 className="page-title">BOQ</h1>
      </div>
      <FileLibraryView category="quantity" />
    </div>
  );
}
