PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE,
  name TEXT NOT NULL,
  designation TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  credentials TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'employee' CHECK(role IN ('studio_lead', 'admin', 'accounts', 'employee', 'dev')),
  password_hash TEXT,
  password_plain TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  last_seen_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_name_nocase ON users(LOWER(name));

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Studio Notice',
  pinned INTEGER NOT NULL DEFAULT 0,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public', 'employee')),
  publish_at TEXT,
  expires_at TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS announcement_reads (
  announcement_id INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (announcement_id, user_id)
);

CREATE TABLE IF NOT EXISTS pages (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT '1.0',
  visibility TEXT NOT NULL DEFAULT 'guest' CHECK(visibility IN ('guest', 'employee')),
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS rooms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  capacity INTEGER NOT NULL DEFAULT 8,
  equipment TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  project_name TEXT NOT NULL DEFAULT '',
  organizer_name TEXT NOT NULL,
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  attendees INTEGER NOT NULL DEFAULT 2,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed', 'cancelled', 'overridden')),
  overridden_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  override_reason TEXT,
  is_blocked INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_bookings_room_time ON bookings(room_id, start_at, end_at, status);

CREATE TABLE IF NOT EXISTS files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL CHECK(category IN (
    'standard', 'reference', 'lineweight', 'software', 'visualization',
    'graphics_outreach', 'graphics_standards', 'graphics_social', 'graphics_models', 'graphics_publications',
    'quantity', 'compliance', 'ai_resource', 'graphic', 'tender', 'misc', 'handbook', 'template', 'form_template'
  )),
  subcategory TEXT NOT NULL DEFAULT '',
  project_tag TEXT NOT NULL DEFAULT '',
  version TEXT NOT NULL DEFAULT '1.0',
  storage_type TEXT NOT NULL DEFAULT 'local' CHECK(storage_type IN ('local', 'gdrive')),
  storage_key TEXT NOT NULL DEFAULT '',
  external_url TEXT,
  original_name TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  visibility TEXT NOT NULL DEFAULT 'employee' CHECK(visibility IN ('guest', 'employee')),
  is_current INTEGER NOT NULL DEFAULT 1,
  supersedes_id INTEGER REFERENCES files(id) ON DELETE SET NULL,
  uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_files_category_current ON files(category, is_current, visibility);

CREATE TABLE IF NOT EXISTS bookmarks (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, file_id)
);

CREATE TABLE IF NOT EXISTS form_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref_no TEXT NOT NULL UNIQUE,
  form_type TEXT NOT NULL CHECK(form_type IN ('travel', 'leave', 'handover', 'mom', 'snag', 'site_report', 'project_report')),
  title TEXT NOT NULL,
  project_name TEXT NOT NULL DEFAULT '',
  author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK(status IN (
    'submitted', 'under_review', 'approved', 'needs_revision', 'settled'
  )),
  revision_note TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL,
  total_amount REAL NOT NULL DEFAULT 0,
  submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_forms_type_status ON form_submissions(form_type, status, submitted_at);
CREATE INDEX IF NOT EXISTS idx_forms_author ON form_submissions(author_id, submitted_at DESC);

CREATE TABLE IF NOT EXISTS form_attachments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id INTEGER NOT NULL REFERENCES form_submissions(id) ON DELETE CASCADE,
  row_index INTEGER,
  filename TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_att_submission ON form_attachments(submission_id);

CREATE TABLE IF NOT EXISTS transmittals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transmittal_id TEXT NOT NULL UNIQUE,
  project_name TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  recipient_firm TEXT NOT NULL DEFAULT '',
  issue_date TEXT NOT NULL,
  purpose TEXT NOT NULL,
  direction TEXT NOT NULL DEFAULT 'outgoing' CHECK(direction IN ('outgoing', 'incoming')),
  drawings_json TEXT NOT NULL DEFAULT '[]',
  linked_file_ids_json TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '',
  created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS drawings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_name TEXT NOT NULL,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  discipline TEXT NOT NULL CHECK(discipline IN ('Architectural', 'Structural', 'MEP', 'Landscape')),
  revision TEXT NOT NULL DEFAULT 'R0',
  status TEXT NOT NULL DEFAULT 'WIP',
  last_issued_at TEXT,
  reserved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(project_name, code)
);
CREATE INDEX IF NOT EXISTS idx_drawings_project ON drawings(project_name, discipline);

CREATE TABLE IF NOT EXISTS activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  actor_email TEXT NOT NULL DEFAULT 'system',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_log(created_at DESC);

CREATE TABLE IF NOT EXISTS tenders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tender_ref TEXT NOT NULL UNIQUE,
  project_name TEXT NOT NULL,
  title TEXT NOT NULL,
  due_date TEXT NOT NULL,
  estimated_value REAL NOT NULL DEFAULT 0,
  vendor_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Draft' CHECK(status IN ('Draft', 'Floating', 'Evaluation', 'Awarded', 'Closed')),
  notes TEXT NOT NULL DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS studio_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  event_date TEXT NOT NULL,
  event_time TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Studio Event',
  color TEXT NOT NULL DEFAULT 'black',
  visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public', 'private')),
  notes TEXT NOT NULL DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_studio_events_date ON studio_events(event_date);

CREATE TABLE IF NOT EXISTS employee_cvs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER UNIQUE NOT NULL,
  data_json TEXT NOT NULL,
  docx_storage_key TEXT NOT NULL DEFAULT '',
  docx_filename TEXT NOT NULL DEFAULT '',
  docx_size_bytes INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS dev_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL DEFAULT 'Guest',
  author_email TEXT NOT NULL DEFAULT '',
  route TEXT NOT NULL,
  selector TEXT NOT NULL,
  element_text TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_dev_notes_created ON dev_notes(created_at DESC);

CREATE TABLE IF NOT EXISTS problem_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL DEFAULT '',
  route TEXT NOT NULL DEFAULT '/',
  description TEXT NOT NULL,
  screenshot_key TEXT NOT NULL DEFAULT '',
  screenshot_name TEXT NOT NULL DEFAULT '',
  screenshot_mime TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'resolved')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_problem_reports_status ON problem_reports(status, id DESC);
