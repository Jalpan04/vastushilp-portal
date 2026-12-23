import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { DOCUMENTS_LINKS, SectionNav } from "@/components/features/SectionNav";

const CARDS = [
  { href: "/documents/graphics/outreach", title: "Outreach" },
  { href: "/documents/graphics/standards", title: "Graphics Standards" },
  { href: "/documents/graphics/social-media", title: "Social Media" },
  { href: "/documents/graphics/models-photographs", title: "Models & Photographs" },
  { href: "/documents/graphics/publications", title: "Publications" },
];

export default function GraphicsDocsPage() {
  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <h1 className="page-title">Graphics &amp; Communication</h1>
        </div>
      </div>

      <SectionNav links={DOCUMENTS_LINKS} />

      <div className="grid-3">
        {CARDS.map((card) => (
          <Link key={card.href} href={card.href} className="card card-interactive form-hub-card">
            <h2 style={{ fontSize: "1.4rem", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.2 }}>
              {card.title}
            </h2>
            <div className="row-between">
              <span className="tabular muted text-xs">Open Section</span>
              <ArrowDown size={16} strokeWidth={1.65} className="form-hub-arrow" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
