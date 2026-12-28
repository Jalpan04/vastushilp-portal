import { z } from "zod";

export const STAFF_ROLE_VALUES = ["studio_lead", "admin", "accounts", "employee", "dev"] as const;

export const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(180).optional(),
  name: z.string().trim().min(1).max(180).optional(),
  email: z.string().trim().min(1).max(180).optional(),
  password: z.string().min(1).max(200),
});

export const announcementSchema = z.object({
  title: z.string().min(2).max(160),
  body: z.string().min(2).max(10000),
  category: z.string().min(2).max(60),
  pinned: z.boolean().optional().default(false),
  visibility: z.enum(["public", "employee"]).optional().default("public"),
  expires_at: z.string().nullable().optional(),
  archived: z.boolean().optional().default(false),
});

export const pageSchema = z.object({
  slug: z.string().min(2).max(80),
  title: z.string().min(2).max(160),
  content: z.string().min(1),
  version: z.string().min(1).max(24).optional().default("1.0"),
  visibility: z.enum(["guest", "employee"]).optional().default("guest"),
});

export const bookingCreateSchema = z.object({
  room_id: z.coerce.number().int().positive(),
  title: z.string().min(2).max(140),
  project_name: z.string().max(140).optional().default(""),
  start_at: z.string().min(10),
  end_at: z.string().min(10),
  attendees: z.coerce.number().int().min(1).max(200).optional().default(2),
  notes: z.string().max(1000).optional().default(""),
  override: z.boolean().optional().default(false),
  override_reason: z.string().max(300).optional().default(""),
  is_blocked: z.boolean().optional().default(false),
});

export const bookingUpdateSchema = z.object({
  title: z.string().min(2).max(140).optional(),
  project_name: z.string().max(140).optional(),
  start_at: z.string().min(10).optional(),
  end_at: z.string().min(10).optional(),
  attendees: z.coerce.number().int().min(1).max(200).optional(),
  notes: z.string().max(1000).optional(),
  status: z.enum(["confirmed", "cancelled", "overridden"]).optional(),
});

export const formSubmissionSchema = z.object({
  form_type: z.enum(["travel", "leave", "handover", "mom", "snag", "site_report", "project_report"]),
  title: z.string().min(2).max(180),
  project_name: z.string().max(140).optional().default(""),
  payload: z.record(z.unknown()),
  total_amount: z.coerce.number().min(0).optional().default(0),
});

export const formStatusSchema = z.object({
  status: z.enum(["submitted", "under_review", "approved", "needs_revision", "settled"]),
  revision_note: z.string().max(1000).optional().default(""),
});

export const transmittalSchema = z.object({
  project_name: z.string().min(1).max(140),
  recipient_name: z.string().min(1).max(140),
  recipient_firm: z.string().max(140).optional().default(""),
  issue_date: z.string().min(8).max(20),
  purpose: z.string().min(2).max(80),
  direction: z.enum(["outgoing", "incoming"]).optional().default("outgoing"),
  drawings: z.array(
    z.object({
      code: z.string().min(1),
      title: z.string().min(1),
      revision: z.string().default("R0"),
      copies: z.coerce.number().int().min(1).default(1),
    })
  ).min(1),
  linked_file_ids: z.array(z.coerce.number().int()).optional().default([]),
  notes: z.string().max(1000).optional().default(""),
});

export const drawingCreateSchema = z.object({
  project_name: z.string().min(1).max(140),
  code: z.string().min(1).max(40),
  title: z.string().min(1).max(180),
  discipline: z.enum(["Architectural", "Structural", "MEP", "Landscape"]),
  revision: z.string().max(16).optional().default("R0"),
  status: z.string().max(40).optional().default("WIP"),
  last_issued_at: z.string().nullable().optional(),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180).optional().or(z.literal("")),
  designation: z.string().max(120).optional().default(""),
  phone: z.string().max(40).optional().default(""),
  credentials: z.string().max(120).optional().default(""),
  role: z.enum(STAFF_ROLE_VALUES).optional().default("employee"),
  password: z.string().min(4).max(200).optional().or(z.literal("")),
});

export const roomCreateSchema = z.object({
  name: z.string().min(2).max(100),
  capacity: z.coerce.number().int().min(1).max(200).optional().default(8),
  equipment: z.string().max(300).optional().default(""),
});
