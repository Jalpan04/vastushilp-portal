import React from "react";
import { formatCurrency, formatDate, sanitizeRichHtml } from "@/lib/format";
import {
  CHECKLIST_ITEMS,
  formatMonthYear,
  formatOrdinalDate,
  type ExperienceProjectItem,
  type FileHandoverRow,
  type HandoverChecklistEntry,
  type ProjectStatusRow,
  type SignoffRow,
} from "@/lib/deboarding";
import { MarkdownView } from "@/components/ui/MarkdownView";

interface SubmissionDetailProps {
  formType: string;
  payload: Record<string, unknown>;
}

export function SubmissionDetailView({ formType, payload }: SubmissionDetailProps) {
  if (formType === "travel") {
    const kind = String(payload.reimbursementType || "");

    // Current Food & Material Reimbursement schema
    if (kind === "food" || kind === "material" || Array.isArray(payload.foodRows)) {
      const isMaterial = kind === "material";
      const foodRows = Array.isArray(payload.foodRows) ? (payload.foodRows as Array<Record<string, unknown>>) : [];
      const applicants = Array.isArray(payload.applicants)
        ? (payload.applicants as string[]).filter(Boolean)
        : payload.applicantName
          ? [String(payload.applicantName)]
          : [];

      return (
        <div className="stack-md">
          {applicants.length > 0 && (
            <div className="stack-xs">
              <div className="section-label">{isMaterial ? "Material Bought By" : "Food Bought By"}</div>
              <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                {applicants.map((name) => (
                  <span key={name} className="badge">{name}</span>
                ))}
              </div>
            </div>
          )}
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Project</th>
                  <th>Team Lead</th>
                  <th>Purpose</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {foodRows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="muted">
                      {isMaterial ? "No material expense rows recorded." : "No food expense rows recorded."}
                    </td>
                  </tr>
                )}
                {foodRows.map((r, i) => (
                  <tr key={i}>
                    <td style={{ whiteSpace: "nowrap" }}>{formatDate(String(r.date || ""))}</td>
                    <td className="cell-sans">{String(r.project || "—")}</td>
                    <td className="cell-sans">{String(r.team_lead || "—")}</td>
                    <td className="cell-sans muted">{String(r.purpose || "—")}</td>
                    <td className="num" style={{ whiteSpace: "nowrap" }}>{formatCurrency(Number(r.amount) || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    // Current Travel Reimbursement schema
    if (kind === "travel" || Array.isArray(payload.travelRows)) {
      const travelRows = Array.isArray(payload.travelRows) ? (payload.travelRows as Array<Record<string, unknown>>) : [];
      return (
        <div className="stack-md">
          <FieldGrid
            items={[
              ["Applicant", payload.applicantName],
              ["Total Kilometers", payload.totalKm !== undefined ? `${payload.totalKm} km` : undefined],
            ]}
          />
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Site Name</th>
                  <th>Location</th>
                  <th>Mode</th>
                  <th className="num">KM</th>
                  <th>Team Leader</th>
                  <th>Chief Accountant</th>
                </tr>
              </thead>
              <tbody>
                {travelRows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="muted">No travel rows recorded.</td>
                  </tr>
                )}
                {travelRows.map((r, i) => (
                  <tr key={i}>
                    <td style={{ whiteSpace: "nowrap" }}>{formatDate(String(r.date || ""))}</td>
                    <td className="cell-sans" style={{ fontWeight: 500 }}>{String(r.site_name || "—")}</td>
                    <td className="cell-sans">{String(r.location || "—")}</td>
                    <td className="cell-sans" style={{ whiteSpace: "nowrap" }}>{String(r.mode || "—")}</td>
                    <td className="num" style={{ whiteSpace: "nowrap" }}>{String(r.kilometers || "0")}</td>
                    <td className="cell-sans muted">{String(r.team_leader || "—")}</td>
                    <td className="cell-sans muted">{String(r.chief_accountant || "—")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    // Legacy fallback (older submissions with payload.rows)
    const rows = Array.isArray(payload.rows) ? (payload.rows as Array<Record<string, unknown>>) : [];
    const hasRoute = rows.some((r) => Boolean(r.origin || r.destination));
    return (
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Mode</th>
              {hasRoute && <th>Route</th>}
              <th>Notes</th>
              <th className="num">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={hasRoute ? 5 : 4} className="muted">No expense rows recorded.</td>
              </tr>
            )}
            {rows.map((r, i) => (
              <tr key={i}>
                <td style={{ whiteSpace: "nowrap" }}>{String(r.date || "—")}</td>
                <td className="cell-sans" style={{ whiteSpace: "nowrap" }}>{String(r.mode || "—")}</td>
                {hasRoute && (
                  <td className="cell-sans">
                    {[r.origin, r.destination].filter(Boolean).join(" → ") || "—"}
                  </td>
                )}
                <td className="cell-sans muted">{String(r.description || r.project_code || "—")}</td>
                <td className="num" style={{ whiteSpace: "nowrap" }}>{formatCurrency(Number(r.amount) || 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (formType === "leave") {
    const s1Status = String(payload.signatory1Status || "pending");
    const s2Status = String(payload.signatory2Status || "pending");
    const sigBadge = (st: string) =>
      st === "approved" ? "badge badge-ok" : st === "declined" ? "badge badge-danger" : "badge";

    const selectedDays = Array.isArray(payload.selectedDays)
      ? (payload.selectedDays as Array<{ date?: unknown; duration?: unknown }>).filter((d) => typeof d?.date === "string")
      : [];
    const selectedDaysLabel =
      selectedDays.length > 0
        ? selectedDays
            .map((d) => {
              const iso = String(d.date);
              const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
              const fmt = m ? `${m[3]}-${m[2]}-${m[1].slice(2)}` : iso;
              return `${fmt} (${d.duration === "half" ? "Half" : "Full"})`;
            })
            .join(", ")
        : undefined;
    const leavingLabel = !selectedDaysLabel && payload.startDate
      ? `${formatDate(String(payload.startDate))}${payload.leavingTime ? ` · ${payload.leavingTime}` : ""}`
      : undefined;
    const resumingLabel = !selectedDaysLabel && payload.endDate
      ? `${formatDate(String(payload.endDate))}${payload.resumingTime ? ` · ${payload.resumingTime}` : ""}`
      : undefined;
    const purposeLabel = payload.purpose
      ? `${payload.purpose}${payload.otherPurpose ? ` — ${payload.otherPurpose}` : ""}`
      : payload.leaveType;

    return (
      <div className="stack-md">
        <FieldGrid
          items={[
            ["Applicant", payload.applicantName],
            ["Designation", payload.designation],
            ["Purpose of Leave", purposeLabel],
            ["Duration", payload.days ? `${payload.days} day(s)` : undefined],
            ["Selected Days", selectedDaysLabel],
            ["Leaving", leavingLabel],
            ["Resuming", resumingLabel],
            ["Application Date", payload.applicationDate ? formatDate(String(payload.applicationDate)) : undefined],
            ["Handover Contact", payload.handoverTo],
          ]}
        />
        {(Boolean(payload.signatory1Name) || Boolean(payload.signatory2Name)) && (
          <div className="stack-xs">
            <div className="section-label">2-Signature Approval</div>
            <div className="grid-2">
              {Boolean(payload.signatory1Name) && (
                <div style={{ padding: "10px 12px", border: "1px solid var(--hairline)", background: "var(--surface)" }} className="row-between">
                  <div>
                    <div className="muted text-xs">Team / Project Leader</div>
                    <div className="text-sm" style={{ fontWeight: 500 }}>{String(payload.signatory1Name)}</div>
                  </div>
                  <span className={sigBadge(s1Status)}>{s1Status}</span>
                </div>
              )}
              {Boolean(payload.signatory2Name) && (
                <div style={{ padding: "10px 12px", border: "1px solid var(--hairline)", background: "var(--surface)" }} className="row-between">
                  <div>
                    <div className="muted text-xs">General Manager</div>
                    <div className="text-sm" style={{ fontWeight: 500 }}>{String(payload.signatory2Name)}</div>
                  </div>
                  <span className={sigBadge(s2Status)}>{s2Status}</span>
                </div>
              )}
            </div>
          </div>
        )}
        {Boolean(payload.reason) && <TextSection label="Reason & Remarks" value={String(payload.reason)} />}
      </div>
    );
  }

  if (formType === "handover") {
    const kind = String(payload.deboardingKind || "");

    if (kind === "checklist") {
      const details = (payload.details || {}) as Record<string, unknown>;
      const entries = (payload.entries || {}) as Record<string, HandoverChecklistEntry>;
      const fileRows = Array.isArray(payload.fileRows)
        ? (payload.fileRows as FileHandoverRow[]).filter(
            (r) => r.project || r.fileName || r.recipient || r.status || r.path
          )
        : [];
      const projectRows = Array.isArray(payload.projectRows)
        ? (payload.projectRows as ProjectStatusRow[]).filter(
            (r) => r.projectName || r.client || r.currentStage || r.nextMilestone || r.takenOverBy
          )
        : [];
      const signoffs = Array.isArray(payload.signoffs)
        ? (payload.signoffs as SignoffRow[]).filter((s) => s.name || s.signature || s.date)
        : [];
      const filledItems = CHECKLIST_ITEMS.filter((item) => {
        const e = entries[item.id];
        return e && (e.status || e.recipient || e.verifiedBy || e.path || e.remarks || e.targetDate);
      });

      return (
        <div className="stack-md">
          <FieldGrid
            items={[
              ["Leaving Employee", details.employeeName],
              ["Employee ID", details.employeeId],
              ["Department", details.department],
              ["Designation", details.designation],
              ["Studio Lead", details.studioLead],
              ["Successor", details.successor],
              ["Date of Joining", details.dateOfJoining ? formatDate(String(details.dateOfJoining)) : undefined],
              ["Date of Resignation", details.dateOfResignation ? formatDate(String(details.dateOfResignation)) : undefined],
              ["Last Working Day", details.lastWorkingDay ? formatDate(String(details.lastWorkingDay)) : undefined],
              ["Handover Date", details.handoverDate ? formatDate(String(details.handoverDate)) : undefined],
              ["Personal Email", details.personalEmail],
              ["Personal Mobile", details.personalMobile],
              ["Overall Status", details.overallStatus],
              [
                "Progress",
                payload.totalItems
                  ? `${Number(payload.closedCount || 0)} of ${Number(payload.totalItems)} items closed`
                  : undefined,
              ],
            ]}
          />

          {filledItems.length > 0 && (
            <div className="stack-xs">
              <div className="section-label">Checklist Items</div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: 52 }}>ID</th>
                      <th>Task</th>
                      <th>Recipient</th>
                      <th>Status</th>
                      <th>Verified</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filledItems.map((item) => {
                      const e = entries[item.id];
                      return (
                        <tr key={item.id}>
                          <td className="tabular">{item.id}</td>
                          <td className="cell-sans">
                            <div>{item.description}</div>
                            {(e.path || e.remarks) && (
                              <div className="muted text-xs" style={{ marginTop: 2 }}>
                                {[e.path, e.remarks].filter(Boolean).join(" | ")}
                              </div>
                            )}
                          </td>
                          <td className="cell-sans">{e.recipient || "—"}</td>
                          <td>
                            <span
                              className={
                                e.status === "Done"
                                  ? "badge badge-ok"
                                  : e.status === "In Progress"
                                  ? "badge badge-warn"
                                  : "badge"
                              }
                            >
                              {e.status || "—"}
                            </span>
                          </td>
                          <td className="cell-sans muted">{e.verifiedBy || "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {fileRows.length > 0 && (
            <div className="stack-xs">
              <div className="section-label">File Handover</div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>File Type</th>
                      <th>File Name</th>
                      <th>Recipient</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fileRows.map((r) => (
                      <tr key={r.id}>
                        <td className="cell-sans">{r.project || "—"}</td>
                        <td className="cell-sans">{r.fileType || "—"}</td>
                        <td className="cell-sans">{r.fileName || "—"}</td>
                        <td className="cell-sans">{r.recipient || "—"}</td>
                        <td>
                          <span
                            className={
                              r.status === "Done"
                                ? "badge badge-ok"
                                : r.status === "In Progress"
                                ? "badge badge-warn"
                                : "badge"
                            }
                          >
                            {r.status || "—"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {projectRows.length > 0 && (
            <div className="stack-xs">
              <div className="section-label">Project Status</div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>Client</th>
                      <th>Stage</th>
                      <th>Next Milestone</th>
                      <th>Taken Over By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projectRows.map((r) => (
                      <tr key={r.id}>
                        <td className="cell-sans">{r.projectName || "—"}</td>
                        <td className="cell-sans">{r.client || "—"}</td>
                        <td className="cell-sans">{r.currentStage || "—"}</td>
                        <td className="cell-sans muted">{r.nextMilestone || "—"}</td>
                        <td className="cell-sans">{r.takenOverBy || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {signoffs.length > 0 && (
            <div className="stack-xs">
              <div className="section-label">Sign-off</div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Role</th>
                      <th>Name</th>
                      <th>Signature</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {signoffs.map((s) => (
                      <tr key={s.role}>
                        <td className="cell-sans" style={{ fontWeight: 500 }}>{s.role}</td>
                        <td className="cell-sans">{s.name || "—"}</td>
                        <td className="cell-sans">{s.signature || "—"}</td>
                        <td className="muted">{s.date ? formatDate(s.date) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      );
    }

    if (kind === "experience_letter") {
      const salutation = String(payload.salutation || "Mr.");
      const employeeName = String(payload.employeeName || "");
      const designation = String(payload.designation || "Architect");
      const fromText = formatMonthYear(String(payload.fromPeriod || ""));
      const toText = formatMonthYear(String(payload.toPeriod || ""));
      const issueDate = formatOrdinalDate(String(payload.issueDate || ""));
      const signatoryName = String(payload.signatoryName || "Rajeev Kathpalia");
      const signatoryTitle = String(payload.signatoryTitle || "");
      const projects = Array.isArray(payload.projects)
        ? (payload.projects as ExperienceProjectItem[]).filter((x) => x && x.name)
        : [];

      return (
        <div className="stack-md">
          <FieldGrid
            items={[
              ["Issue Date", issueDate || undefined],
              ["Employee", `${salutation} ${employeeName}`.trim()],
              ["Designation", designation],
              ["Period", fromText || toText ? `${fromText || "—"} to ${toText || "—"}` : undefined],
              ["Signatory", [signatoryName, signatoryTitle].filter(Boolean).join(" — ")],
            ]}
          />
          {projects.length > 0 && (
            <div className="stack-xs">
              <div className="section-label">Projects Worked On</div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: 42 }}>#</th>
                      <th>Project</th>
                      <th>Sub-points (Page 1)</th>
                      <th>Detailed Role & Contribution (Page 2+)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projects.map((proj, idx) => (
                      <tr key={proj.id || idx}>
                        <td className="tabular">{idx + 1}</td>
                        <td className="cell-sans" style={{ fontWeight: 500 }}>{proj.name}</td>
                        <td className="cell-sans">
                          {Array.isArray(proj.bullets) && proj.bullets.length > 0
                            ? proj.bullets.join(" · ")
                            : "—"}
                        </td>
                        <td className="cell-sans muted" style={{ whiteSpace: "pre-wrap" }}>
                          {proj.description || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      );
    }

    // Legacy handover submission fallback
    const assets = Array.isArray(payload.assets) ? (payload.assets as string[]) : [];
    return (
      <div className="stack-md">
        <FieldGrid
          items={[
            ["Handover Track", payload.track],
            ["Effective Date", payload.effectiveDate ? formatDate(String(payload.effectiveDate)) : undefined],
            ["Recipient", payload.recipientName],
            ["Recipient Email", payload.recipientEmail],
          ]}
        />
        {Boolean(payload.serverPaths) && <TextSection label="Server Paths, Drawings & BIM Files" value={String(payload.serverPaths)} />}
        {Boolean(payload.pendingTasks) && <TextSection label="Pending Action Items & Deadlines" value={String(payload.pendingTasks)} />}
        {assets.length > 0 && (
          <div>
            <div className="section-label" style={{ marginBottom: 6 }}>Studio Assets Returned / Transferred</div>
            <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
              {assets.map((a) => (
                <span key={a} className="badge badge-ok">{a}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (formType === "mom") {
    const actions = Array.isArray(payload.actions) ? (payload.actions as Array<Record<string, unknown>>) : [];
    const vssAttendees = Array.isArray(payload.vssAttendees) ? (payload.vssAttendees as string[]) : [];
    const extAttendees = Array.isArray(payload.externalAttendees) ? (payload.externalAttendees as string[]) : [];
    const rawHtmlSource =
      typeof payload.bodyHtml === "string"
        ? payload.bodyHtml
        : typeof payload.html === "string"
          ? payload.html
          : "";
    const safeHtml = sanitizeRichHtml(rawHtmlSource);
    const dateTime = payload.meetingDate
      ? `${formatDate(String(payload.meetingDate))}${payload.meetingTime ? ` · ${payload.meetingTime}` : ""}`
      : undefined;

    return (
      <div className="stack-md">
        <FieldGrid
          items={[
            ["Date & Time", dateTime],
            ["Venue", payload.venue || payload.location],
            ["Client / External Firm", payload.externalFirm],
            [
              "Attendees",
              vssAttendees.length === 0 && extAttendees.length === 0
                ? payload.attendees || [payload.attendeesInternal, payload.attendeesExternal].filter(Boolean).join(" · ")
                : undefined,
            ],
          ]}
        />
        {(vssAttendees.length > 0 || extAttendees.length > 0) && (
          <div className="grid-2">
            {vssAttendees.length > 0 && (
              <div className="stack-xs">
                <div className="section-label">VSS LLP Attendees</div>
                <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                  {vssAttendees.map((n) => (
                    <span key={n} className="badge">{n}</span>
                  ))}
                </div>
              </div>
            )}
            {extAttendees.length > 0 && (
              <div className="stack-xs">
                <div className="section-label">{String(payload.externalFirm || "External")} Attendees</div>
                <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                  {extAttendees.map((n) => (
                    <span key={n} className="badge">{n}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {safeHtml ? (
          <div className="mom-editor-surface" style={{ minHeight: "auto", padding: 14, border: "1px solid var(--hairline)" }} dangerouslySetInnerHTML={{ __html: safeHtml }} />
        ) : Boolean(payload.body) ? (
          <MarkdownView content={String(payload.body)} />
        ) : Boolean(payload.agenda) ? (
          <TextSection label="Agenda & Summary" value={String(payload.agenda)} />
        ) : null}
        {actions.length > 0 && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Action Item</th>
                  <th>Owner</th>
                  <th>Deadline</th>
                </tr>
              </thead>
              <tbody>
                {actions.map((a, i) => (
                  <tr key={i}>
                    <td className="cell-sans">{String(a.point || "—")}</td>
                    <td className="cell-sans">{String(a.owner || "—")}</td>
                    <td>{String(a.deadline || "—")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  if (formType === "snag") {
    return (
      <div className="stack-md">
        <FieldGrid
          items={[
            ["Floor / Zone", payload.zone],
            ["Trade", payload.trade],
            ["Priority", payload.priority],
            ["Status", payload.snagStatus],
            ["Target Closure", payload.targetDate],
          ]}
        />
        {Boolean(payload.defect) && <TextSection label="Observation & Required Rectification" value={String(payload.defect)} />}
      </div>
    );
  }

  if (formType === "site_report") {
    return (
      <div className="stack-md">
        <FieldGrid
          items={[
            ["Visit Date", payload.visitDate],
            ["Weather", payload.weather],
            ["Workforce", payload.workforce],
          ]}
        />
        {Boolean(payload.progress) && <TextSection label="Progress Observed" value={String(payload.progress)} />}
        {Boolean(payload.bottlenecks) && <TextSection label="Issues & Next Steps" value={String(payload.bottlenecks)} />}
      </div>
    );
  }

  if (formType === "project_report") {
    return (
      <div className="stack-md">
        <FieldGrid
          items={[
            ["Reporting Period", payload.period],
            ["Stage", payload.stage],
          ]}
        />
        {Boolean(payload.summary) && <TextSection label="Executive Summary" value={String(payload.summary)} />}
        {Boolean(payload.milestones) && <TextSection label="Milestones & Consultant Coordination" value={String(payload.milestones)} />}
      </div>
    );
  }

  return null;
}

function FieldGrid({ items }: { items: Array<[string, unknown]> }) {
  const valid = items.filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "");
  if (valid.length === 0) return null;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, padding: 14, border: "1px solid var(--hairline)", background: "var(--surface)" }}>
      {valid.map(([label, val]) => (
        <div key={label}>
          <div className="tabular muted text-xs" style={{ marginBottom: 2 }}>{label}</div>
          <div className="text-sm" style={{ fontWeight: 500 }}>{String(val)}</div>
        </div>
      ))}
    </div>
  );
}

function TextSection({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="section-label" style={{ marginBottom: 6 }}>{label}</div>
      <p className="secondary text-sm" style={{ whiteSpace: "pre-wrap" }}>{value}</p>
    </div>
  );
}
