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
  handover: "/work/handover",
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

export function sanitizeRichHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(/<(script|iframe|object|embed|style|link|meta|base)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|iframe|object|embed|style|link|meta|base)[^>]*\/?>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(["'])\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"']*\2/gi, '$1="#"');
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
