export type StaffRole = "studio_lead" | "admin" | "accounts" | "employee" | "dev";
export type Role = "guest" | StaffRole;

export const SESSION_COOKIE = "sangath_session";
export const INTERN_COOKIE = "sangath_intern";

export const STAFF_ROLES: StaffRole[] = ["studio_lead", "admin", "accounts", "employee", "dev"];

export const ROLE_LABELS: Record<Role, string> = {
  guest: "Guest",
  studio_lead: "Studio Lead",
  admin: "Admin",
  accounts: "Accounts",
  employee: "Employee",
  dev: "Dev",
};

export function hasConsoleAccess(role: Role): boolean {
  return role === "admin" || role === "studio_lead" || role === "accounts" || role === "dev";
}

export function canReviewForms(role: Role): boolean {
  return role === "admin" || role === "studio_lead" || role === "accounts";
}

export function canPostPublicCalendar(role: Role): boolean {
  return role === "admin" || role === "studio_lead";
}
