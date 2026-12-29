export function formatTransmittalId(year: number, seq: number): string {
  return `VS-TR-${year}-${String(seq).padStart(3, "0")}`;
}

export function formatFormRef(type: string, year: number, seq: number): string {
  const map: Record<string, string> = {
    travel: "TRV",
    leave: "LVE",
    handover: "HND",
    mom: "MOM",
    snag: "SNG",
    site_report: "SIT",
    project_report: "PRJ",
  };
  return `VS-${map[type] || "FRM"}-${year}-${String(seq).padStart(3, "0")}`;
}

export function todayLocalIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const FORM_ROUTE: Record<string, string> = {
  travel: "/work/reimbursement",
  leave: "/work/leave",
  handover: "/work/deboarding",
  mom: "/work/mom",
  snag: "/work/snag",
  site_report: "/work/site-report",
  project_report: "/work/project-report",
};

export const FILE_CATEGORY_LABELS: Record<string, string> = {
  standard: "Archicad Standards",
  reference: "Documentation Standards",
  lineweight: "Documentation Standards",
  software: "Software & AI",
  visualization: "Graphics Standards",
  graphics_outreach: "Graphics Standards",
  graphics_standards: "Graphics Standards",
  graphics_social: "Instagram Templates",
  graphics_models: "Graphics Standards",
  graphics_publications: "Graphics Standards",
  ai_resource: "Prompt Bank (Software & AI)",
  quantity: "BOQ (Engineering)",
  compliance: "Data Sheets (Engineering)",
  graphic: "Graphics Standards",
  tender: "Documents to Apply (Tenders)",
  misc: "Misc",
  template: "Blank Format",
  form_template: "Blank Form",
  handbook: "Handbook",
};

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function statusBadgeClass(status: string): string {
  if (status === "approved" || status === "settled") return "badge badge-ok";
  if (status === "needs_revision") return "badge badge-danger";
  if (status === "under_review") return "badge badge-warn";
  return "badge";
}

export const CORE_PAGE_SLUGS = [
  "readme",
  "onboarding-intern",
  "onboarding-staff",
  "handbook",
  "internship-format",
  "quantity-guide",
  "compliance-guide",
  "ai-resources-guide",
] as const;

export function escapeHtml(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function safeHref(url: string): string {
  const trimmed = String(url ?? "").trim();
  if (!trimmed) return "#";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "mailto:") {
      return trimmed;
    }
  } catch {
    // Reject invalid or non-allowlisted protocols
  }
  return "#";
}

export function csvCell(val: unknown): string {
  let s = String(val ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function sanitizeRichHtml(html: string): string {
  if (!html) return "";
  const allowedTags = new Set([
    "p", "br", "b", "strong", "i", "em", "u", "s", "strike",
    "h1", "h2", "h3", "h4", "ul", "ol", "li", "blockquote",
    "table", "thead", "tbody", "tr", "th", "td", "a", "span", "div", "hr",
  ]);
  const dropWithContent = new Set([
    "script", "style", "iframe", "object", "embed", "svg", "math",
    "noscript", "noembed", "noframes", "textarea", "title", "xmp", "template",
  ]);

  const sanitizeAttrs = (tag: string, rawAttrs: string): string => {
    if (!rawAttrs) return "";
    const out: string[] = [];
    const attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let m: RegExpExecArray | null;
    while ((m = attrRe.exec(rawAttrs)) !== null) {
      const name = m[1].toLowerCase();
      const rawVal = (m[2] ?? m[3] ?? m[4] ?? "").trim();
      if (name.startsWith("on") || name === "srcdoc" || name === "formaction" || name === "xlink:href") continue;
      if (tag === "a" && name === "href") {
        const cleaned = rawVal.replace(/[\x00-\x20\x7f]+/g, "").replace(/&#x?[0-9a-f]+;?/gi, "");
        const safe = safeHref(cleaned);
        out.push(`href="${escapeHtml(safe)}"`);
        if (safe.startsWith("http://") || safe.startsWith("https://")) {
          out.push(`target="_blank" rel="noreferrer noopener"`);
        }
      } else if ((tag === "td" || tag === "th") && (name === "colspan" || name === "rowspan")) {
        const num = parseInt(rawVal, 10);
        if (Number.isFinite(num) && num > 0 && num <= 50) out.push(`${name}="${num}"`);
      } else if (name === "class") {
        const safeCls = rawVal.replace(/[^a-zA-Z0-9_\-\s]/g, "").trim();
        if (safeCls) out.push(`class="${safeCls}"`);
      } else if (name === "style") {
        // Allow only safe typography/alignment/border inline rules (no url(), expression(), position, etc.)
        const safeDecls = rawVal
          .split(";")
          .map((d) => d.trim())
          .filter((d) => {
            if (!d || /url\s*\(|expression\s*\(|javascript:|behavior\s*:|@import/i.test(d)) return false;
            const colon = d.indexOf(":");
            if (colon < 0) return false;
            const prop = d.slice(0, colon).trim().toLowerCase();
            return [
              "text-align", "font-weight", "font-style", "text-decoration",
              "color", "background-color", "border", "border-collapse",
              "padding", "margin", "width", "vertical-align",
            ].includes(prop);
          });
        if (safeDecls.length > 0) out.push(`style="${escapeHtml(safeDecls.join("; "))}"`);
      }
    }
    return out.length ? ` ${out.join(" ")}` : "";
  };

  let s = html;
  // Strip HTML comments and dangerous elements with their content (multi-pass for nesting)
  for (let pass = 0; pass < 3; pass++) {
    const prev = s;
    s = s.replace(/<!--[\s\S]*?-->/g, "");
    for (const tag of dropWithContent) {
      s = s.replace(new RegExp(`<${tag}(?:[\\s/>][^>]*)?>[\\s\\S]*?<\\/${tag}\\s*>`, "gi"), "");
      s = s.replace(new RegExp(`<${tag}(?:[\\s/>][^>]*)?\\/?>`, "gi"), "");
    }
    if (s === prev) break;
  }

  // Rewrite every remaining tag strictly against allowlist
  s = s.replace(/<\s*(\/?)\s*([a-zA-Z0-9]+)([\s\S]*?)>/g, (_full, slash: string, rawTag: string, rest: string) => {
    const tag = rawTag.toLowerCase();
    if (!allowedTags.has(tag)) return "";
    if (slash) return `</${tag}>`;
    const selfClose = /\/\s*$/.test(rest) || tag === "br" || tag === "hr";
    const attrs = rest.replace(/\/\s*$/, "");
    const safeA = sanitizeAttrs(tag, attrs);
    return selfClose ? `<${tag}${safeA} />` : `<${tag}${safeA}>`;
  });

  return s;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

function parseDateInput(iso: string): Date {
  const trimmed = iso.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T00:00:00`);
  }
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed.replace(" ", "T")}Z`);
  }
  return new Date(trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T"));
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = parseDateInput(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = parseDateInput(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount || 0);
}

export function nextDrawingCode(existingCodes: string[], discipline: string): string {
  const prefixMap: Record<string, string> = {
    Architectural: "A",
    Structural: "S",
    MEP: "M",
    Landscape: "L",
  };
  const prefix = prefixMap[discipline] || "A";
  let max = 0;
  const re = new RegExp(`^${prefix}-?(\\d+)`, "i");
  for (const code of existingCodes) {
    const m = code.trim().match(re);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > max) max = n;
    }
  }
  return `${prefix}-${String(max + 1).padStart(3, "0")}`;
}
