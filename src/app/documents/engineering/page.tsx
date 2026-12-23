import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { DOCUMENTS_LINKS, SectionNav } from "@/components/features/SectionNav";

const CARDS = [
  { href: "/documents/engineering/quantity", title: "Quantity" },
  { href: "/documents/engineering/compliance", title: "Compliance" },
  { href: "/documents/engineering/graphic-standards", title: "Graphic Standards" },
];

export default function EngineeringPage() {
  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <h1 className="page-title">Engineering</h1>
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
