import { BackLink } from "@/components/ui/BackLink";
import { FileLibraryView } from "@/components/features/FileLibraryView";

export default function GraphicsSocialMediaPage() {
  return (
    <div className="container page-section">
      <BackLink fallbackHref="/documents/graphics/standards" />
      <div className="page-header">
        <h1 className="page-title">Instagram Templates</h1>
      </div>
      <FileLibraryView category="graphics_social" emptyText="No Instagram templates uploaded yet." />
    </div>
  );
}
