import type Database from "better-sqlite3";

export function allocateNextTransmittalId(db: Database.Database, year: number): string {
  const tx = db.transaction(() => {
    const prefix = `VS-TR-${year}-`;
    const rows = db
      .prepare("SELECT transmittal_id FROM transmittals WHERE transmittal_id LIKE ?")
      .all(`${prefix}%`) as Array<{ transmittal_id: string }>;
    let max = 0;
    for (const r of rows) {
      const tail = r.transmittal_id.slice(prefix.length);
      const n = parseInt(tail, 10);
      if (Number.isFinite(n) && n > max) max = n;
    }
    return `${prefix}${String(max + 1).padStart(3, "0")}`;
  });
  return tx.immediate();
}

export function allocateNextFormRef(db: Database.Database, formType: string, year: number): string {
  const map: Record<string, string> = {
    travel: "TRV",
    leave: "LVE",
    handover: "HND",
    mom: "MOM",
    snag: "SNG",
    site_report: "SIT",
    project_report: "PRJ",
  };
  const prefix = `VS-${map[formType] || "FRM"}-${year}-`;
  const rows = db
    .prepare("SELECT ref_no FROM form_submissions WHERE ref_no LIKE ?")
    .all(`${prefix}%`) as Array<{ ref_no: string }>;
  let max = 0;
  for (const r of rows) {
    const n = parseInt(r.ref_no.slice(prefix.length), 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}
